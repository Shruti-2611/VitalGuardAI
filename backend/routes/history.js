// @route   GET /api/predict/history
// @access  Private
router.get("/history", protect, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;

    const limit = parseInt(req.query.limit) || 10;

    const from = (page - 1) * limit;

    const to = from + limit - 1;

    const { data, error, count } = await supabase
      .from("predictions")
      .select("*", { count: "exact" })
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw error;

    res.status(200).json({
      success: true,

      data: (data || []).map(mapPrediction),

      pagination: {
        page,
        limit,
        total: count || 0,
        pages: Math.ceil((count || 0) / limit) || 1,
      },
    });
  } catch (error) {
    console.error("History fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Error fetching prediction history",
      error: error.message,
    });
  }
});
