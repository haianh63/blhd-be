const Joi = require('joi');

const studentCreateSchema = Joi.object({
  student_id: Joi.string().required(),
  full_name: Joi.string().required(),
  class_id: Joi.string().required(),
  parent_contact: Joi.string().allow(null, '')
});

const checkinCreateSchema = Joi.object({
  student_id: Joi.string().required(),
  mood_rating: Joi.number().integer().min(1).max(5).required(),
  open_feedback: Joi.string().allow(null, '').optional()
});

const chatRequestSchema = Joi.object({
  student_id: Joi.string().required(),
  message: Joi.string().required()
});

const dailyBehaviorCreateSchema = Joi.object({
  student_id: Joi.string().required(),
  check_date: Joi.date().required(),
  attendance: Joi.boolean().default(true),
  discipline_score: Joi.number().integer().min(0).max(10).default(10),
  teacher_note: Joi.string().allow(null, '')
});

const userLoginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required()
});

const teacherCreateSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
  full_name: Joi.string().required(),
  email: Joi.string().email().allow(null, '')
});

const forgotPasswordSchema = Joi.object({
  username: Joi.string().required()
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  new_password: Joi.string().min(6).required(),
  confirm_password: Joi.string().valid(Joi.ref('new_password')).required().messages({
    'any.only': 'Xác nhận mật khẩu không khớp'
  })
});

module.exports = {
  studentCreateSchema,
  checkinCreateSchema,
  chatRequestSchema,
  dailyBehaviorCreateSchema,
  userLoginSchema,
  teacherCreateSchema,
  forgotPasswordSchema,
  resetPasswordSchema
};
