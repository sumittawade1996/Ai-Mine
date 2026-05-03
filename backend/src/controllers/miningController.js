const User = require('../models/User');
const MiningSession = require('../models/MiningSession');

const MINING_COOLDOWN = 2 * 60 * 60 * 1000; // 2 hours in milliseconds
const MIN_POINTS = 500;
const MAX_POINTS = 1000;

// Start mining session
exports.startMining = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user can mine (cooldown period)
    const now = Date.now();
    const canMine = !user.lastMinedAt || (now - new Date(user.lastMinedAt).getTime()) >= MINING_COOLDOWN;

    if (!canMine) {
      const timeRemaining = MINING_COOLDOWN - (now - new Date(user.lastMinedAt).getTime());
      return res.status(400).json({
        message: 'Mining cooldown active',
        timeRemaining: timeRemaining,
        nextMiningTime: new Date(new Date(user.lastMinedAt).getTime() + MINING_COOLDOWN),
      });
    }

    // Calculate random points between MIN_POINTS and MAX_POINTS
    const earnedPoints = Math.floor(Math.random() * (MAX_POINTS - MIN_POINTS + 1)) + MIN_POINTS;

    // Create mining session
    const miningSession = new MiningSession({
      userId,
      earnedPoints,
      status: 'completed',
      endTime: new Date(),
    });

    await miningSession.save();

    // Update user points and last mined time
    user.aiPoints += earnedPoints;
    user.totalMined += earnedPoints;
    user.lastMinedAt = new Date();

    await user.save();

    res.status(200).json({
      message: 'Mining completed successfully',
      earnedPoints,
      totalPoints: user.aiPoints,
      totalMined: user.totalMined,
      nextMiningTime: new Date(now + MINING_COOLDOWN),
      miningSession,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get mining status
exports.getMiningStatus = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const now = Date.now();
    const lastMined = user.lastMinedAt ? new Date(user.lastMinedAt).getTime() : 0;
    const timeSinceLastMine = now - lastMined;
    const canMine = !user.lastMinedAt || timeSinceLastMine >= MINING_COOLDOWN;

    let timeRemaining = 0;
    let nextMiningTime = new Date();

    if (!canMine) {
      timeRemaining = MINING_COOLDOWN - timeSinceLastMine;
      nextMiningTime = new Date(now + timeRemaining);
    }

    res.status(200).json({
      canMine,
      timeRemaining,
      nextMiningTime,
      lastMinedAt: user.lastMinedAt,
      totalPoints: user.aiPoints,
      totalMined: user.totalMined,
      miningDuration: MINING_COOLDOWN,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get mining history
exports.getMiningHistory = async (req, res) => {
  try {
    const userId = req.userId;
    const { limit = 10, page = 1 } = req.query;

    const skip = (page - 1) * limit;

    const miningHistory = await MiningSession.find({ userId })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const totalCount = await MiningSession.countDocuments({ userId });

    res.status(200).json({
      totalCount,
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / limit),
      miningHistory,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
