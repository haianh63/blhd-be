const { Sequelize } = require('sequelize');
require('dotenv').config();

let sequelize;

// Nếu có DB_URL (connection string), dùng nó
if (process.env.DB_URL) {
  sequelize = new Sequelize(process.env.DB_URL, {
    dialect: 'mysql',
    logging: false, // Set to console.log for debugging
    dialectOptions: {
      // Các tùy chọn bổ sung cho MySQL nếu cần
    }
  });
} else {
  // Nếu không có DB_URL, dùng các biến riêng lẻ
  sequelize = new Sequelize(
    process.env.DB_NAME || 'student_mental_health',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      dialect: 'mysql',
      logging: false,
      dialectOptions: {
        // Các tùy chọn bổ sung cho MySQL nếu cần
      }
    }
  );
}

module.exports = sequelize;
