import Joi from 'joi';


export const registerSchema = Joi.object({
   name: Joi.string()
       .min(2)
       .max(100)
       .required()
       .messages({
           'string.min': 'Name must be at least 2 characters',
           'string.max': 'Name must not exceed 100 characters',
           'any.required': 'Name is required',
       }),


   email: Joi.string()
       .email({ tlds: { allow: false } })
       .required()
       .messages({
           'string.email': 'Please provide a valid email address',
           'any.required': 'Email is required',
       }),


   password: Joi.string()
       .min(8)
       .max(50)
       .pattern(new RegExp('^(?=.*[A-Za-z])(?=.*\\d)'))
       .required()
       .messages({
           'string.min': 'Password must be at least 8 characters',
           'string.pattern.base': 'Password must contain at least one letter and one number',
           'any.required': 'Password is required',
       }),

   gender: Joi.string()
       .valid('woman', 'man', 'non-binary', 'prefer-not-to-say')
       .required()
       .messages({
           'any.only': 'Choose a gender option',
           'any.required': 'Gender is required',
       }),

   phoneNumber: Joi.string()
       .trim()
       .pattern(/^(?=.*[0-9])[+()0-9 .-]{7,30}$/)
       .required()
       .messages({
           'string.pattern.base': 'Enter a valid phone number',
           'any.required': 'Phone number is required',
       }),


   age: Joi.number()
       .integer()
       .min(13)
       .max(120)
       .optional(),
});


export const emailSchema = Joi.object({
   email: Joi.string()
       .email({ tlds: { allow: false } })
       .required()
       .messages({
           'string.email': 'Please provide a valid email address',
           'any.required': 'Email is required',
       }),
});


export const resetPasswordSchema = Joi.object({
   token: Joi.string()
       .required()
       .messages({
           'any.required': 'Reset token is required',
       }),


   newPassword: Joi.string()
       .min(8)
       .max(50)
       .pattern(new RegExp('^(?=.*[A-Za-z])(?=.*\\d)'))
       .required()
       .messages({
           'string.min': 'Password must be at least 8 characters',
           'string.pattern.base': 'Password must contain at least one letter and one number',
           'any.required': 'New password is required',
       }),
});
