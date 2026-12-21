-- 1. Automatic updated_at maintenance
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_user_preferences_updated_at
    BEFORE UPDATE ON user_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_goals_updated_at
    BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_parameters_updated_at
    BEFORE UPDATE ON parameters FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_baselines_updated_at
    BEFORE UPDATE ON baselines FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_entries_updated_at
    BEFORE UPDATE ON entries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_entry_values_updated_at
    BEFORE UPDATE ON entry_values FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_app_settings_updated_at
    BEFORE UPDATE ON app_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Ownership integrity on parameters, baselines, and entries
CREATE OR REPLACE FUNCTION validate_parameter_owner()
RETURNS TRIGGER AS $$
DECLARE
    goal_owner UUID;
BEGIN
    SELECT user_id INTO goal_owner FROM goals WHERE id = NEW.goal_id;
    IF goal_owner IS NULL OR goal_owner <> NEW.user_id THEN
        RAISE EXCEPTION 'Parameter owner must match its goal owner';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parameters_owner_check
    BEFORE INSERT OR UPDATE ON parameters
    FOR EACH ROW EXECUTE FUNCTION validate_parameter_owner();

CREATE OR REPLACE FUNCTION validate_baseline_owner()
RETURNS TRIGGER AS $$
DECLARE
    param_owner UUID;
BEGIN
    SELECT user_id INTO param_owner FROM parameters WHERE id = NEW.parameter_id;
    IF param_owner IS NULL OR param_owner <> NEW.user_id THEN
        RAISE EXCEPTION 'Baseline owner must match its parameter owner';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_baselines_owner_check
    BEFORE INSERT OR UPDATE ON baselines
    FOR EACH ROW EXECUTE FUNCTION validate_baseline_owner();

CREATE OR REPLACE FUNCTION validate_entry_owner()
RETURNS TRIGGER AS $$
DECLARE
    goal_owner UUID;
BEGIN
    SELECT user_id INTO goal_owner FROM goals WHERE id = NEW.goal_id;
    IF goal_owner IS NULL OR goal_owner <> NEW.user_id THEN
        RAISE EXCEPTION 'Entry owner must match its goal owner';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_entries_owner_check
    BEFORE INSERT OR UPDATE ON entries
    FOR EACH ROW EXECUTE FUNCTION validate_entry_owner();

-- 3. Database-level data type & range enforcement on entry_values
CREATE OR REPLACE FUNCTION validate_entry_value()
RETURNS TRIGGER AS $$
DECLARE
    v_entry_user UUID;
    v_entry_goal UUID;
    v_param RECORD;
BEGIN
    SELECT user_id, goal_id INTO v_entry_user, v_entry_goal
    FROM entries WHERE id = NEW.entry_id;

    SELECT user_id, goal_id, data_type, min_value, max_value INTO v_param
    FROM parameters WHERE id = NEW.parameter_id;

    IF v_entry_user IS NULL OR v_param.user_id IS NULL THEN
        RAISE EXCEPTION 'Entry or parameter does not exist';
    END IF;

    IF NEW.user_id <> v_entry_user OR v_param.user_id <> v_entry_user THEN
        RAISE EXCEPTION 'Entry value owner mismatch';
    END IF;

    IF v_entry_goal <> v_param.goal_id THEN
        RAISE EXCEPTION 'Parameter does not belong to the entry goal';
    END IF;

    IF v_param.data_type = 'boolean' THEN
        IF NEW.value_bool IS NULL THEN
            RAISE EXCEPTION 'Boolean parameter requires value_bool';
        END IF;
    ELSIF v_param.data_type = 'text' THEN
        IF NEW.value_text IS NULL THEN
            RAISE EXCEPTION 'Text parameter requires value_text';
        END IF;
    ELSE
        IF NEW.value_numeric IS NULL THEN
            RAISE EXCEPTION 'Numeric parameter (%) requires value_numeric', v_param.data_type;
        END IF;

        IF v_param.data_type IN ('integer', 'rating') AND NEW.value_numeric <> TRUNC(NEW.value_numeric) THEN
            RAISE EXCEPTION 'Parameter of type % requires a whole number', v_param.data_type;
        END IF;

        IF v_param.min_value IS NOT NULL AND NEW.value_numeric < v_param.min_value THEN
            RAISE EXCEPTION 'Value % is below minimum %', NEW.value_numeric, v_param.min_value;
        END IF;

        IF v_param.max_value IS NOT NULL AND NEW.value_numeric > v_param.max_value THEN
            RAISE EXCEPTION 'Value % exceeds maximum %', NEW.value_numeric, v_param.max_value;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_entry_values_validate
    BEFORE INSERT OR UPDATE ON entry_values
    FOR EACH ROW EXECUTE FUNCTION validate_entry_value();

-- 4. Prevent tightening parameter bounds if existing entry values would fall outside
CREATE OR REPLACE FUNCTION validate_parameter_range_update()
RETURNS TRIGGER AS $$
DECLARE
    out_of_range_count BIGINT;
BEGIN
    IF NEW.min_value IS DISTINCT FROM OLD.min_value OR NEW.max_value IS DISTINCT FROM OLD.max_value THEN
        SELECT COUNT(*) INTO out_of_range_count
        FROM entry_values
        WHERE parameter_id = NEW.id
          AND value_numeric IS NOT NULL
          AND (
              (NEW.min_value IS NOT NULL AND value_numeric < NEW.min_value) OR
              (NEW.max_value IS NOT NULL AND value_numeric > NEW.max_value)
          );

        IF out_of_range_count > 0 THEN
            RAISE EXCEPTION 'Cannot update range: % existing entry value(s) fall outside [%, %]',
                out_of_range_count, NEW.min_value, NEW.max_value;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parameters_range_guard
    BEFORE UPDATE ON parameters
    FOR EACH ROW EXECUTE FUNCTION validate_parameter_range_update();
