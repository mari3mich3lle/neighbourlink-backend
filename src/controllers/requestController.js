const ServiceRequest = require('../models/ServiceRequest');
const User = require('../models/User');
const { Op } = require('sequelize');

exports.createRequest = async (req, res) => {
  try {
    const { title, description, category, requiredSkills, scheduledDate, isUrgent } = req.body;

    const images = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    const request = await ServiceRequest.create({
      clientId: req.user.id,
      title,
      description,
      category,
      requiredSkills: requiredSkills || [],
      scheduledDate,
      isUrgent: isUrgent || false,
      images
    });

    res.status(201).json({
      success: true,
      request
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getRequests = async (req, res) => {
  try {
    const { status, category, clientId } = req.query;

    const where = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (clientId) where.clientId = clientId;

    // Volunteers see only pending requests (not their own if they're also clients)
    if (req.user.userType === 'volunteer' && !clientId) {
      where.status = 'pending';
      where.clientId = { [Op.ne]: req.user.id };
    }

    const requests = await ServiceRequest.findAll({
      where,
      include: [{
        model: User,
        as: 'client',
        attributes: ['id', 'name', 'rating', 'profilePhoto']
      }],
      order: [
        ['isUrgent', 'DESC'],
        ['createdAt', 'DESC']
      ]
    });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getRequestById = async (req, res) => {
  try {
    const request = await ServiceRequest.findByPk(req.params.id, {
      include: [{
        model: User,
        as: 'client',
        attributes: ['id', 'name', 'email', 'rating', 'profilePhoto']
      }]
    });

    if (!request) {
      return res.status(404).json({ 
        success: false, 
        message: 'Request not found' 
      });
    }

    res.status(200).json({
      success: true,
      request
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.updateRequest = async (req, res) => {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);

    if (!request) {
      return res.status(404).json({ 
        success: false, 
        message: 'Request not found' 
      });
    }

    if (request.clientId !== req.user.id) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized to update this request' 
      });
    }

    const { title, description, category, requiredSkills, scheduledDate, isUrgent, status } = req.body;

    const updateData = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (category) updateData.category = category;
    if (requiredSkills) updateData.requiredSkills = requiredSkills;
    if (scheduledDate) updateData.scheduledDate = scheduledDate;
    if (isUrgent !== undefined) updateData.isUrgent = isUrgent;
    if (status) updateData.status = status;

    await request.update(updateData);

    res.status(200).json({
      success: true,
      request
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.deleteRequest = async (req, res) => {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);

    if (!request) {
      return res.status(404).json({ 
        success: false, 
        message: 'Request not found' 
      });
    }

    if (request.clientId !== req.user.id) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized to delete this request' 
      });
    }

    await request.destroy();

    res.status(200).json({
      success: true,
      message: 'Request deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};