import { createClient } from "https://esm.sh/@supabase/supabase-js@2.118.0";

export const SUPABASE_URL = "https://agkrfxqdfviztqulrsnt.supabase.co";
const SUPABASE_KEY = "sb_publishable_Up9og2isHmvAeUlyqAsKWw_1W8xYKCW";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
