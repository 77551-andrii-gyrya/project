import supabase from './supabase.js';

/**
 * Update sheet rating count and average
 */
export const updateSheetRating = async (sheetId) => {
  try {
    const { data: ratings, error: ratingsError } = await supabase
      .from('ratings')
      .select('rating_value')
      .eq('sheet_id', sheetId);

    if (ratingsError) throw ratingsError;

    if (ratings.length === 0) {
      return await supabase
        .from('sheets')
        .update({ rating_count: 0, average_rating: 0 })
        .eq('id', sheetId);
    }

    const sum = ratings.reduce((acc, r) => acc + r.rating_value, 0);
    const average = (sum / ratings.length).toFixed(2);

    return await supabase
      .from('sheets')
      .update({
        rating_count: ratings.length,
        average_rating: parseFloat(average),
        updated_at: new Date()
      })
      .eq('id', sheetId);
  } catch (error) {
    console.error('Error updating sheet rating:', error);
    return { error };
  }
};

/**
 * Get sheet with comments and ratings
 */
export const getSheetWithDetails = async (sheetId) => {
  try {
    const { data: sheet, error: sheetError } = await supabase
      .from('sheets')
      .select('*')
      .eq('id', sheetId)
      .single();

    if (sheetError) throw sheetError;

    const { data: comments } = await supabase
      .from('comments')
      .select('*')
      .eq('sheet_id', sheetId)
      .order('created_at', { ascending: false });

    const { data: ratings } = await supabase
      .from('ratings')
      .select('*')
      .eq('sheet_id', sheetId);

    return {
      sheet,
      comments: comments || [],
      ratings: ratings || []
    };
  } catch (error) {
    console.error('Error fetching sheet details:', error);
    return { error };
  }
};

/**
 * Delete sheet and all related data
 */
export const deleteSheetWithData = async (sheetId) => {
  try {
    // This will cascade delete due to foreign keys
    const { error } = await supabase
      .from('sheets')
      .delete()
      .eq('id', sheetId);

    return { error };
  } catch (error) {
    console.error('Error deleting sheet:', error);
    return { error };
  }
};
