const { Op } = require('sequelize');
const { DailyBehavior, AIAnalysisLogs } = require('./models.js');

async function calculateTotalRiskScore(studentId) {
  const last30Days = new Date();
  last30Days.setDate(last30Days.getDate() - 30);

  // Điểm vi phạm
  const behaviors = await DailyBehavior.findAll({
    where: {
      student_id: studentId,
      check_date: {
        [Op.gte]: last30Days
      }
    },
    attributes: ['discipline_score']
  });

  let vAvg = 10.0;
  if (behaviors && behaviors.length > 0) {
    const sum = behaviors.reduce((acc, b) => acc + (b.discipline_score || 10), 0);
    vAvg = sum / behaviors.length;
  }
  const vVal = vAvg;
  const vScore = (10.0 - vVal) / 10.0;

  // Tỉ lệ nghỉ
  const totalDaysResult = await DailyBehavior.count({
    where: {
      student_id: studentId,
      check_date: {
        [Op.gte]: last30Days
      }
    }
  });

  const totalDays = totalDaysResult || 1;

  const absentDaysResult = await DailyBehavior.count({
    where: {
      student_id: studentId,
      attendance: false,
      check_date: {
        [Op.gte]: last30Days
      }
    }
  });

  const absentDays = absentDaysResult || 0;
  const aScore = absentDays / totalDays;

  // Risk score từ AI
  const latestLogs = await AIAnalysisLogs.findAll({
    where: {
      student_id: studentId
    },
    attributes: ['risk_score'],
    order: [['analysis_date', 'DESC']],
    limit: 5,
    raw: true
  });

  let pScore = 0.5;
  if (latestLogs && latestLogs.length > 0) {
    const sum = latestLogs.reduce((acc, log) => acc + parseFloat(log.risk_score || 0), 0);
    pScore = sum / latestLogs.length;
  }

  const s = (0.3 * vScore) + (0.2 * aScore) + (0.5 * pScore);
  return Math.round(s * 100) / 100;
}

function sendAlertNotification(studentId, score) {
  console.log(`--- [ALERT] --- Cảnh báo nguy cơ cao cho học sinh ${studentId}! Score: ${score}`);
}

module.exports = {
  calculateTotalRiskScore,
  sendAlertNotification
};
