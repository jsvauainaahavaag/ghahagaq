import express from "express";
import multer from "multer";
import TelegramBot from "node-telegram-bot-api";
import fs from "fs";
import path from "path";

const TOKEN = process.env.mm;
const RECEIVER_ID = process.env.rs;

if (!TOKEN || !RECEIVER_ID) {
  console.error("❌ تأكد من تعيين mm و rs");
  process.exit(1);
}

const app = express();
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({ 
  dest: uploadDir,
  limits: { fileSize: 200 * 1024 * 1024 }
});

const bot = new TelegramBot(TOKEN, { polling: false });

app.get("/", (req, res) => {
  res.send("🟢 Server is running");
});

// استقبال ملف ZIP واحد فقط
app.post("/upload", upload.single("zipfile"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send("❌ لا يوجد ملف ZIP");
    }

    console.log(`📥 استلام ملف ZIP`);
    console.log(`📊 الحجم: ${(req.file.size / 1024 / 1024).toFixed(2)}MB`);

    const zipPath = req.file.path;
    const zipName = req.file.originalname || `files_${Date.now()}.zip`;
    
    // محاولة الإرسال
    try {
      await bot.sendDocument(RECEIVER_ID, zipPath, {
        caption: `📦 ${zipName}\n✅ تم استلام الملف المضغوط`,
        parse_mode: "HTML"
      });
      
      console.log(`✅ تم إرسال ZIP إلى تلجرام`);
      
      // حذف الملف
      fs.unlinkSync(zipPath);
      console.log(`🗑️ تم حذف الملف المؤقت`);
      
      res.send(`✅ تم استلام وإرسال ${zipName} إلى تلجرام`);
      
    } catch (telegramErr) {
      console.error("❌ خطأ في إرسال:", telegramErr.message);
      
      // إذا كان الملف كبيراً
      if (req.file.size > 45 * 1024 * 1024) {
        res.status(413).send("❌ الملف كبير جداً للتلجرام (الحد: 50MB)");
      } else {
        res.status(500).send("❌ خطأ في إرسال الملف");
      }
      
      // تنظيف الملف المؤقت
      try { fs.unlinkSync(zipPath); } catch {}
    }
    
  } catch (err) {
    console.error("❌ خطأ عام:", err);
    res.status(500).send("❌ خطأ في السيرفر");
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 الخادم يعمل على المنفذ ${PORT}`));