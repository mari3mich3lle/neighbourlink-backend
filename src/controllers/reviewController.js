const Review = require('../models/Review');
const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');
const sequelize = require('../config/database');

exports.createReview = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { requestId, reviewedUserId, rating, comment, tags } = req.body;

    // Verify request exists and is completed
    const request = await ServiceRequest.findByPk(requestId);
    if (!request) {
      await t.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Request not found' 
      });
    }

    if (request.status !== 'completed') {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'Can only review completed requests' 
      });
    }

    // Check if already reviewed
    const existingReview = await Review.findOne({
      where: { 
        requestId,
        reviewerId: req.user.id,
        reviewedUserId
      }
    });

    if (existingReview) {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'You have already reviewed this user for this request' 
      });
    }

    // Create review
    const review = await Review.create({
      requestId,
      reviewerId: req.user.id,
      reviewedUserId,
      rating,
      comment,
      tags: tags || []
    }, { transaction: t });

    // Update user's rating
    const reviewedUser = await User.findByPk(reviewedUserId);
    const allReviews = await Review.findAll({
      where: { reviewedUserId }
    });

    const totalRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
    const newRating = totalRating / allReviews.length;

    await reviewedUser.update({
      rating: newRating,
      completedTasks: reviewedUser.completedTasks + 1
    }, { transaction: t });

    await t.commit();

    res.status(201).json({
      success: true,
      review
    });
  } catch (error) {
    await t.rollback();
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getReviews = async (req, res) => {
  try {
    const { userId } = req.query;

    const where = {};
    if (userId) where.reviewedUserId = userId;

    const reviews = await Review.findAll({
      where,
      include: [
        {
          model: User,
          as: 'reviewer',
          attributes: ['id', 'name', 'profilePhoto']
        },
        {
          model: ServiceRequest,
          as: 'request',
          attributes: ['id', 'title', 'category']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getReviewStats = async (req, res) => {
  try {
    const { userId } = req.params;

    const reviews = await Review.findAll({
      where: { reviewedUserId: userId }
    });

    const stats = {
      totalReviews: reviews.length,
      averageRating: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    };

    if (reviews.length > 0) {
      const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
      stats.averageRating = totalRating / reviews.length;

      reviews.forEach(review => {
        stats.ratingDistribution[review.rating]++;
      });
    }

    res.status(200).json({
      success: true,
      stats
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};