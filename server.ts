import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit to support high-resolution base64 images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Helper to sanitize base64 string
function extractBase64Data(dataUrl: string): { data: string; mimeType: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  // Default to png if header is missing
  return { mimeType: "image/png", data: dataUrl.replace(/^data:image\/\w+;base64,/, "") };
}

// Gemini AI Inpainting / Watermark Removal Endpoint
app.post("/api/remove-watermark", async (req, res) => {
  try {
    const { image, mask, prompt, engine } = req.body;

    if (!image) {
      return res.status(400).json({ error: "缺失原图数据" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "未配置 GEMINI_API_KEY，请在 AI Studio 设置或环境变量中添加。",
        fallbackToLocal: true
      });
    }

    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const originalImg = extractBase64Data(image);
    
    // Construct text prompt for watermark / object removal
    const userPrompt = prompt || 
      "You are an expert image restoration and content-aware inpainting AI. " +
      "The first image provided is the original image containing a watermark, text, logo, or unwanted element marked or highlighted. " +
      (mask ? "The second image is a composite overlay where bright red/highlighted regions mark the exact areas to be erased and filled. " : "") +
      "Task: Seamlessly erase and remove all watermarks, logos, dates, text, and unwanted objects from the marked regions. " +
      "Fill the erased regions naturally by seamlessly reconstructing the background texture, patterns, gradients, and lighting consistent with the surrounding area. " +
      "Ensure there are no traces, blurs, or visual artifacts left. Return ONLY the high quality repaired image without any watermark, text, or overlay.";

    const parts: any[] = [
      {
        inlineData: {
          mimeType: originalImg.mimeType,
          data: originalImg.data,
        },
      }
    ];

    if (mask) {
      const maskImg = extractBase64Data(mask);
      parts.push({
        inlineData: {
          mimeType: maskImg.mimeType,
          data: maskImg.data,
        },
      });
    }

    parts.push({ text: userPrompt });

    // Call Gemini Image Editing model
    // Using gemini-3.1-flash-lite-image by default or gemini-3.1-flash-image
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite-image",
      contents: {
        parts: parts,
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1", // The model will adapt to input or return generated image
        }
      }
    });

    let resultImageUrl: string | null = null;
    let resultText = "";

    if (response.candidates && response.candidates[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          const mime = part.inlineData.mimeType || "image/png";
          resultImageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        } else if (part.text) {
          resultText += part.text;
        }
      }
    }

    if (resultImageUrl) {
      return res.json({ success: true, image: resultImageUrl });
    } else {
      return res.status(502).json({
        error: resultText || "模型未能生成修复后的图像，请重试或尝试本地极速修复。",
        fallbackToLocal: true,
      });
    }

  } catch (error: any) {
    console.error("Inpainting API Error:", error);
    return res.status(500).json({
      error: error?.message || "图像处理失败，已自动开启本地智能修复备选方案。",
      fallbackToLocal: true,
    });
  }
});

// Vite & Static middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Watermark Remover Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
