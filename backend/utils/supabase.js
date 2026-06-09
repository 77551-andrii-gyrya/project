import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

// Helper function to handle errors
export const handleError = (error, defaultMessage = 'An error occurred') => {
  console.error(error);
  return {
    error: error?.message || defaultMessage,
    details: error?.details || null
  };
};

// Helper function to increment stats
export const incrementUserStat = async (userId, statField, increment = 1) => {
  try {
    const { data: currentStats } = await supabase
      .from('user_stats')
      .select(statField)
      .eq('user_id', userId)
      .single();

    const newValue = (currentStats?.[statField] || 0) + increment;

    const { data, error } = await supabase
      .from('user_stats')
      .update({ [statField]: newValue, updated_at: new Date() })
      .eq('user_id', userId)
      .select();

    return { data, error };
  } catch (error) {
    return { data: null, error };
  }
};

export default supabase;
