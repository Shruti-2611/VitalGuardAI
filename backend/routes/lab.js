const express = require("express");

console.log("✅ NEW LAB ROUTE ACTIVE");

const multer = require("multer");
const { PdfReader } = require("pdfreader");
const axios = require("axios");
const { protect } = require("../middleware/auth");
const supabase = require("../config/supabase");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"), false);
    }
  },
});

// Extract text from PDF
function extractTextFromPDF(buffer) {
  return new Promise((resolve, reject) => {
    let text = "";

    new PdfReader().parseBuffer(buffer, (err, item) => {
      if (err) {
        reject(err);
      } else if (!item) {
        resolve(text);
      } else if (item.text) {
        text += item.text + " ";
      }
    });
  });
}

// Analyze Lab Report
router.post("/analyze", protect, upload.single("report"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    let extractedText;

    try {
      extractedText = await extractTextFromPDF(req.file.buffer);
    } catch (parseErr) {
      console.error("PDF Parse Error:", parseErr);

      return res.status(400).json({
        success: false,
        message: "Failed to parse PDF. Please upload a valid digital PDF.",
      });
    }

    if (!extractedText || extractedText.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: "Scanned PDF detected or no readable text found.",
      });
    }

    console.log("📄 Extracted Text:", extractedText.substring(0, 500));

    // Send extracted text to DistilBERT Flask API
    let flaskResponse;

    try {
      flaskResponse = await axios.post("http://127.0.0.1:5001/predict", {
        symptoms: extractedText,
      });
    } catch (apiErr) {
      console.error("Flask API Error:", apiErr.message);

      return res.status(500).json({
        success: false,
        message: "DistilBERT analysis service is not running.",
      });
    }

    const prediction = flaskResponse.data;

    // Create formatted analysis object
    const analysis = {
      patient: {
        name: "Detected Patient",
        date: new Date().toLocaleDateString(),
        lab: "Uploaded Laboratory",
      },

      summary: {
        total: 1,
        normal: prediction.prediction === "Normal" ? 1 : 0,
        borderline: 0,
        abnormal: prediction.prediction !== "Normal" ? 1 : 0,
      },

      results: [
        {
          test: "AI Disease Prediction",
          value: prediction.prediction,
          unit: "",
          normalRange: "Normal",
          status: prediction.prediction === "Normal" ? "normal" : "abnormal",

          plainEnglish:
            prediction.prediction === "Normal"
              ? "No major abnormality detected."
              : `Possible indication of ${prediction.prediction}.`,

          detail:
            prediction.description ||
            "AI model detected patterns based on uploaded report.",

          concern:
            prediction.prediction === "Normal" ? null : prediction.prediction,
        },
      ],

      doctorQuestions: [
        "Should additional tests be performed?",
        "Are these findings clinically significant?",
        "Do I need medication or lifestyle changes?",
      ],

      overallInsight:
        prediction.summary ||
        `AI analysis suggests possible ${prediction.prediction}.`,
    };

    // Save to Supabase
    const { data: report, error } = await supabase
      .from("lab_reports")
      .insert({
        user_id: req.user.id,
        file_name: req.file.originalname,
        report_date: new Date().toISOString(),
        analysis,
      })
      .select()
      .single();

    if (error) {
      console.error("Supabase Error:", error);
      throw error;
    }

    res.json({
      success: true,
      report: mapReport(report),
    });
  } catch (err) {
    console.error("Lab Analysis Error:", err);

    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// Fetch history
router.get("/history", protect, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("lab_reports")
      .select("*")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json({
      success: true,
      reports: (data || []).map(mapReport),
    });
  } catch (err) {
    console.error("History Fetch Error:", err);

    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// Map database row
function mapReport(row) {
  return {
    _id: row.id,
    id: row.id,
    userId: row.user_id,
    fileName: row.file_name,
    reportDate: row.report_date,
    analysis: row.analysis,
    createdAt: row.created_at,
  };
}

module.exports = router;

// const express = require('express');
// const multer = require('multer');
// const { PdfReader } = require('pdfreader');
// // const Anthropic = require('@anthropic-ai/sdk');
// const { protect } = require('../middleware/auth');
// const supabase = require('../config/supabase');

// const router = express.Router();
// const upload = multer({
//     storage: multer.memoryStorage(),
//     limits: { fileSize: 10 * 1024 * 1024 },
//     fileFilter: (req, file, cb) => {
//         if (file.mimetype === 'application/pdf') {
//             cb(null, true);
//         } else {
//             cb(new Error('Only PDF files are allowed'), false);
//         }
//     }
// });

// // const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// // Helper: extract text from PDF buffer using pdfreader
// function extractTextFromPDF(buffer) {
//     return new Promise((resolve, reject) => {
//         let text = '';
//         new PdfReader().parseBuffer(buffer, (err, item) => {
//             if (err) {
//                 reject(err);
//             } else if (!item) {
//                 // End of file
//                 resolve(text);
//             } else if (item.text) {
//                 text += item.text + ' ';
//             }
//         });
//     });
// }

// router.post('/analyze', protect, upload.single('report'), async (req, res) => {
//     try {
//         if (!req.file) {
//             return res.status(400).json({ success: false, message: 'No file uploaded' });
//         }

//         let extractedText;
//         try {
//             extractedText = await extractTextFromPDF(req.file.buffer);
//         } catch (parseErr) {
//             console.error('PDF parse error:', parseErr);
//             return res.status(400).json({
//                 success: false,
//                 message: 'Failed to parse the PDF. Please ensure it is a valid, non-scanned PDF file.'
//             });
//         }

//         if (!extractedText || extractedText.trim().length < 10) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'This appears to be a scanned PDF or contains no extractable text. Text extraction failed. Please upload a digital PDF.'
//             });
//         }

//         const systemPrompt = `You are a medical lab report analyzer. The user has uploaded a lab report.
// Extract ALL test values and return ONLY a valid JSON object.
// No preamble, no markdown, no explanation outside the JSON.

// Return this exact structure:
// {
//   "patient": {
//     "name": "string or null",
//     "date": "string or null",
//     "lab": "string or null"
//   },
//   "summary": {
//     "total": number,
//     "normal": number,
//     "borderline": number,
//     "abnormal": number
//   },
//   "results": [
//     {
//       "test": "Test name",
//       "value": "e.g. 11.2",
//       "unit": "e.g. g/dL",
//       "normalRange": "e.g. 12.0 - 17.5",
//       "status": "normal" | "borderline" | "abnormal",
//       "plainEnglish": "One sentence explanation a non-doctor can understand",
//       "detail": "2-3 sentence deeper explanation of what this means for health",
//       "concern": "What symptom or condition this could relate to (or null)"
//     }
//   ],
//   "doctorQuestions": [
//     "Question 1 to ask doctor",
//     "Question 2 to ask doctor",
//     "Question 3 to ask doctor"
//   ],
//   "overallInsight": "2-3 sentence plain English summary of the overall report"
// }`;

//         // const message = await anthropic.messages.create({
//         //     model: 'claude-3-5-sonnet-20241022',
//         //     max_tokens: 4096,
//         //     system: systemPrompt,
//         //     messages: [{ role: 'user', content: `Lab Report Text:\n${extractedText}` }]
//         // });

//         // const rawText = message.content[0].text;
//         // const cleanJson = rawText.replace(/```json|```/g, '').trim();
//         // const analysis = JSON.parse(cleanJson);

//         if (!analysis.results || analysis.results.length === 0) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'No lab values detected. Please ensure this is a blood/lab report.'
//             });
//         }

//         const { data: report, error } = await supabase
//             .from('lab_reports')
//             .insert({
//                 user_id: req.user.id,
//                 file_name: req.file.originalname,
//                 report_date: analysis.patient?.date || new Date().toISOString(),
//                 analysis
//             })
//             .select()
//             .single();

//         if (error) throw error;

//         res.json({ success: true, report: mapReport(report) });
//     } catch (err) {
//         console.error('Lab Analysis Error:', err);
//         res.status(500).json({ success: false, message: err.message });
//     }
// });

// router.get('/history', protect, async (req, res) => {
//     try {
//         const { data, error } = await supabase
//             .from('lab_reports')
//             .select('*')
//             .eq('user_id', req.user.id)
//             .order('created_at', { ascending: false });

//         if (error) throw error;

//         res.json({ success: true, reports: (data || []).map(mapReport) });
//     } catch (err) {
//         res.status(500).json({ success: false, message: err.message });
//     }
// });

// function mapReport(row) {
//     return {
//         _id: row.id,
//         id: row.id,
//         userId: row.user_id,
//         fileName: row.file_name,
//         reportDate: row.report_date,
//         analysis: row.analysis,
//         createdAt: row.created_at
//     };
// }

// module.exports = router;
