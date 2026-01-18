const { DataTypes } = require('sequelize');
const sequelize = require('./database.js');

const RiskLevel = {
  Xanh: 'Xanh',
  Vàng: 'Vàng',
  Đỏ: 'Đỏ'
};

const Student = sequelize.define('Student', {
  student_id: {
    type: DataTypes.STRING(20),
    primaryKey: true,
  },
  full_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  class_id: {
    type: DataTypes.STRING(10),
    allowNull: false,
  },
  risk_level: {
    type: DataTypes.ENUM('Xanh', 'Vàng', 'Đỏ'),
    defaultValue: 'Xanh',
  },
  parent_contact: {
    type: DataTypes.STRING(15),
    allowNull: true,
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'students',
  timestamps: false,
});

const MentalHealthCheckin = sequelize.define('MentalHealthCheckin', {
  form_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  student_id: {
    type: DataTypes.STRING(20),
    allowNull: false,
    references: {
      model: 'students',
      key: 'student_id',
    },
    onDelete: 'CASCADE',
  },
  mood_rating: {
    type: DataTypes.INTEGER,
  },
  open_feedback: {
    type: DataTypes.TEXT,
  },
  original_feedback: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  file_path: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  file_type: {
    type: DataTypes.ENUM('image', 'video', 'audio'),
    allowNull: true,
  },
  ai_sentiment: {
    type: DataTypes.STRING(50),
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'mental_health_checkin',
  timestamps: false,
});

const AIAnalysisLogs = sequelize.define('AIAnalysisLogs', {
  log_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  student_id: {
    type: DataTypes.STRING(20),
    allowNull: false,
    references: {
      model: 'students',
      key: 'student_id',
    },
    onDelete: 'CASCADE',
  },
  analysis_date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  risk_score: {
    type: DataTypes.FLOAT,
  },
  detected_keywords: {
    type: DataTypes.TEXT,
  },
  ai_suggestion: {
    type: DataTypes.TEXT,
  },
  is_notified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  tableName: 'ai_analysis_logs',
  timestamps: false,
});

const ChatHistory = sequelize.define('ChatHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  student_id: {
    type: DataTypes.STRING(20),
    allowNull: false,
    references: {
      model: 'students',
      key: 'student_id',
    },
    onDelete: 'CASCADE',
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  sender: {
    type: DataTypes.STRING(10),
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'chat_history',
  timestamps: false,
});

const DailyBehavior = sequelize.define('DailyBehavior', {
  record_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  student_id: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: 'students',
      key: 'student_id',
    },
  },
  check_date: {
    type: DataTypes.DATEONLY,
  },
  attendance: {
    type: DataTypes.BOOLEAN,
  },
  discipline_score: {
    type: DataTypes.INTEGER,
  },
  teacher_note: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'daily_behavior',
  timestamps: false,
});

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  username: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
  hashed_password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  student_id: {
    type: DataTypes.STRING,
    allowNull: true,
    references: {
      model: 'students',
      key: 'student_id',
    },
  },
}, {
  tableName: 'users',
  timestamps: false,
});

// Define associations
Student.hasMany(MentalHealthCheckin, { foreignKey: 'student_id' });
Student.hasMany(AIAnalysisLogs, { foreignKey: 'student_id' });
Student.hasMany(ChatHistory, { foreignKey: 'student_id' });
Student.hasMany(DailyBehavior, { foreignKey: 'student_id' });
Student.hasOne(User, { foreignKey: 'student_id' });

MentalHealthCheckin.belongsTo(Student, { foreignKey: 'student_id' });
AIAnalysisLogs.belongsTo(Student, { foreignKey: 'student_id' });
ChatHistory.belongsTo(Student, { foreignKey: 'student_id' });
DailyBehavior.belongsTo(Student, { foreignKey: 'student_id' });
User.belongsTo(Student, { foreignKey: 'student_id' });

module.exports = {
  RiskLevel,
  Student,
  MentalHealthCheckin,
  AIAnalysisLogs,
  ChatHistory,
  DailyBehavior,
  User
};
