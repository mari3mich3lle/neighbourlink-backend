const Application = require('../models/Application');
const ServiceRequest = require('../models/ServiceRequest');
const User = require('../models/User');
const sequelize = require('../config/database');

exports.createApplication = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { requestId, message } = req.body;

    // Check if request exists and is pending
    const request = await ServiceRequest.findByPk(requestId);
    if (!request) {
      await t.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Request not found' 
      });
    }

    if (request.status !== 'pending') {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'This request is no longer accepting applications' 
      });
    }

    // Check if volunteer already applied
    const existingApp = await Application.findOne({
      where: { requestId, volunteerId: req.user.id }
    });

    if (existingApp) {
      await t.rollback();
      return res.status(400).json({ 
        success: false, 
        message: 'You have already applied to this request' 
      });
    }

    // Create application
    const application = await Application.create({
      requestId,
      volunteerId: req.user.id,
      message
    }, { transaction: t });

    // Increment application count
    await request.increment('applicationCount', { transaction: t });

    await t.commit();

    // Return with volunteer info
    const applicationWithDetails = await Application.findByPk(application.id, {
      include: [{
        model: User,
        as: 'volunteer',
        attributes: ['id', 'name', 'email', 'rating', 'completedTasks', 'skills', 'profilePhoto']
      }]
    });

    res.status(201).json({
      success: true,
      application: applicationWithDetails
    });
  } catch (error) {
    await t.rollback();
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.getApplications = async (req, res) => {
  try {
    const { requestId, volunteerId, status } = req.query;

    const where = {};
    if (requestId) where.requestId = requestId;
    if (volunteerId) where.volunteerId = volunteerId;
    if (status) where.status = status;

    // Volunteers see only their own applications
    if (req.user.userType === 'volunteer') {
      where.volunteerId = req.user.id;
    }

    const applications = await Application.findAll({
      where,
      include: [
        {
          model: User,
          as: 'volunteer',
          attributes: ['id', 'name', 'email', 'rating', 'completedTasks', 'skills', 'profilePhoto']
        },
        {
          model: ServiceRequest,
          as: 'request',
          attributes: ['id', 'title', 'category', 'status', 'clientId']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json({
      success: true,
      count: applications.length,
      applications
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.acceptApplication = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { id } = req.params;

    const application = await Application.findByPk(id, {
      include: [{
        model: ServiceRequest,
        as: 'request'
      }]
    });

    if (!application) {
      await t.rollback();
      return res.status(404).json({ 
        success: false, 
        message: 'Application not found' 
      });
    }

    // Verify client owns the request
    if (application.request.clientId !== req.user.id) {
      await t.rollback();
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized to accept this application' 
      });
    }

    // Get volunteer info
    const volunteer = await User.findByPk(application.volunteerId);

    // Accept this application
    await application.update({ status: 'accepted' }, { transaction: t });

    // Reject all other applications for this request
    await Application.update(
      { status: 'rejected' },
      { 
        where: { 
          requestId: application.requestId,
          id: { [sequelize.Sequelize.Op.ne]: id }
        },
        transaction: t
      }
    );

    // Update request with assigned volunteer
    await application.request.update({
      status: 'active',
      assignedVolunteerId: application.volunteerId,
      assignedVolunteerName: volunteer.name
    }, { transaction: t });

    await t.commit();

    res.status(200).json({
      success: true,
      application,
      message: 'Application accepted successfully'
    });
  } catch (error) {
    await t.rollback();
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};

exports.rejectApplication = async (req, res) => {
  try {
    const { id } = req.params;

    const application = await Application.findByPk(id, {
      include: [{
        model: ServiceRequest,
        as: 'request'
      }]
    });

    if (!application) {
      return res.status(404).json({ 
        success: false, 
        message: 'Application not found' 
      });
    }

    // Verify client owns the request
    if (application.request.clientId !== req.user.id) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized to reject this application' 
      });
    }

    await application.update({ status: 'rejected' });

    res.status(200).json({
      success: true,
      application,
      message: 'Application rejected'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
};