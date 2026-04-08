const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();
const sequelize = require("./database.js");
const { User } = require("./models.js");
const {
  hashPassword,
  verifyPassword,
  createAccessToken,
  createResetToken,
  verifyToken,
} = require("./auth_utils.js");
const {
  userLoginSchema,
  teacherCreateSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require("./schemas.js");
const checkinRouter = require("./routers/checkin.js");
const chatbotRouter = require("./routers/chatbot.js");
const teacherRouter = require("./routers/teacher.js");

const app = express();

// Middleware
app.use(
  cors({
    origin: "*",
    credentials: true,
    methods: ["*"],
    allowedHeaders: ["*"],
  }),
);

app.use(express.json());

// Serve static files from uploads directory
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
app.use(checkinRouter);
app.use(chatbotRouter);
app.use("/teacher", teacherRouter);

// Auth routes
app.post("/auth/login", async (req, res) => {
  try {
    const { error, value } = userLoginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const userData = value;

    const user = await User.findOne({
      where: { username: userData.username },
    });

    if (!user || !verifyPassword(userData.password, user.hashed_password)) {
      return res
        .status(401)
        .json({ detail: "Tài khoản hoặc mật khẩu không chính xác" });
    }

    const accessToken = createAccessToken({
      sub: user.username,
      role: user.role,
      student_id: user.student_id,
    });

    return res.json({
      access_token: accessToken,
      token_type: "bearer",
      role: user.role,
      student_id: user.student_id,
    });
  } catch (err) {
    console.error("Lỗi đăng nhập:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra khi đăng nhập." });
  }
});

app.post("/auth/register-teacher", async (req, res) => {
  try {
    const { error, value } = teacherCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const teacherData = value;

    const existingUser = await User.findOne({
      where: { username: teacherData.username },
    });

    if (existingUser) {
      return res.status(400).json({ detail: "Tên đăng nhập đã tồn tại" });
    }

    await User.create({
      username: teacherData.username,
      hashed_password: hashPassword(teacherData.password),
      role: "teacher",
      student_id: null,
    });

    return res
      .status(201)
      .json({ message: "Tài khoản giáo viên đã được tạo thành công" });
  } catch (err) {
    console.error("Lỗi hệ thống:", err);
    return res.status(500).json({ detail: `Lỗi hệ thống: ${err.message}` });
  }
});

app.post("/auth/forgot-password", async (req, res) => {
  try {
    const { error, value } = forgotPasswordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const user = await User.findOne({
      where: { username: value.username },
    });

    // Always return a generic response to avoid user enumeration.
    if (!user) {
      return res.json({
        message:
          "Nếu tài khoản tồn tại, mã khôi phục đã được tạo. Vui lòng liên hệ quản trị viên.",
      });
    }

    const resetToken = createResetToken(user.username);

    return res.json({
      message: "Tạo mã khôi phục mật khẩu thành công.",
      reset_token: resetToken,
      expires_in: "15m",
    });
  } catch (err) {
    console.error("Lỗi quên mật khẩu:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra khi xử lý yêu cầu." });
  }
});

app.post("/auth/reset-password", async (req, res) => {
  try {
    const { error, value } = resetPasswordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ detail: error.details[0].message });
    }

    const payload = verifyToken(value.token);
    if (!payload || payload.purpose !== "reset_password" || !payload.sub) {
      return res
        .status(400)
        .json({ detail: "Token khôi phục không hợp lệ hoặc đã hết hạn" });
    }

    const user = await User.findOne({
      where: { username: payload.sub },
    });

    if (!user) {
      return res.status(404).json({ detail: "Không tìm thấy tài khoản" });
    }

    user.hashed_password = hashPassword(value.new_password);
    await user.save();

    return res.json({ message: "Đặt lại mật khẩu thành công" });
  } catch (err) {
    console.error("Lỗi đặt lại mật khẩu:", err);
    return res.status(500).json({ detail: "Có lỗi xảy ra khi đặt lại mật khẩu." });
  }
});

// Initialize database and create default admin
async function initializeDatabase() {
  try {
    await sequelize.authenticate();
    console.log("Kết nối database thành công.");

    // Sync models (create tables if they don't exist)
    await sequelize.sync({ alter: false });

    // Create default admin account
    const adminUser = await User.findOne({
      where: { username: "admin" },
    });

    if (!adminUser) {
      console.log("--- Creating default admin account ---");
      await User.create({
        username: "admin",
        hashed_password: hashPassword("admin"),
        role: "teacher",
        student_id: null,
      });
      console.log("--- Admin account created successfully (admin/admin) ---");
    } else {
      console.log("--- Admin account already exists ---");
    }
  } catch (error) {
    console.error("Lỗi khởi tạo database:", error);
  }
}

// Start server
const PORT = process.env.PORT || 8000;

// Thay đổi phần khởi tạo database và start server
const startServer = async () => {
  try {
    await initializeDatabase();

    // TRÊN CPANEL/LITESPEED:
    // Thêm kiểm tra module.parent để tránh listen nhiều lần khi restart app
    if (!module.parent) {
      app.listen(PORT, () => {
        console.log(`Server đang chạy tại cổng ${PORT}`);
      });
    }
  } catch (error) {
    console.error("Không thể khởi động server:", error);
  }
};

startServer();

module.exports = app;
