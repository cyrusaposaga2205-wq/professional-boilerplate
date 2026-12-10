import Joi from 'joi';

export const createTaskSchema = Joi.object({
  title: Joi.string().min(3).max(255).required().messages({
    'string.min': 'Task title must be at least 3 characters',
    'string.max': 'Task title must not exceed 255 characters',
    'any.required': 'Task title is required',
  }),
  description: Joi.string().max(2000).allow('', null).optional(),
  dueDate: Joi.date().iso().allow(null, '').optional(),
  assignedTo: Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.array().items(Joi.number().integer().positive()).min(1)
    )
    .optional(),
  priority: Joi.string().max(20).default('medium'),
});

export const updateTaskSchema = Joi.object({
  title: Joi.string().trim().min(3).max(255),
  description: Joi.string().max(2000).allow('', null),
  dueDate: Joi.date().iso().allow(null, ''),
  assignedTo: Joi.number().integer().positive(),
  priority: Joi.string().max(20),
  status: Joi.string().valid('todo', 'in-progress', 'done'),
}).min(1);

export const taskIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
