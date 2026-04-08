const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const SECRET_KEY = process.env.SECRET_KEY || "CHAVE_BI_MAT_CUA_BAN";
const ALGORITHM = "HS256";

function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

function verifyPassword(plainPassword, hashedPassword) {
  return bcrypt.compareSync(plainPassword, hashedPassword);
}

function createAccessToken(data) {
  const expire = Math.floor(Date.now() / 1000) + (24 * 60 * 60); // 24 hours
  const payload = {
    ...data,
    exp: expire
  };
  return jwt.sign(payload, SECRET_KEY, { algorithm: ALGORITHM });
}

function createResetToken(username) {
  const expire = Math.floor(Date.now() / 1000) + (15 * 60); // 15 minutes
  const payload = {
    sub: username,
    purpose: "reset_password",
    exp: expire
  };
  return jwt.sign(payload, SECRET_KEY, { algorithm: ALGORITHM });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET_KEY);
  } catch (error) {
    return null;
  }
}

function generateRandomPassword(length = 8) {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return password;
}

module.exports = {
  hashPassword,
  verifyPassword,
  createAccessToken,
  createResetToken,
  verifyToken,
  generateRandomPassword
};
