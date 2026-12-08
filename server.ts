import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize server-side Gemini API client securely
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Endpoint: AI Diagnostics & Parameter Optimization
app.post("/api/ai/diagnostics", async (req, res) => {
  try {
    const telemetry = req.body.telemetry;
    if (!telemetry) {
      return res.status(400).json({ error: "Telemetry data is required" });
    }

    const isDesal = telemetry.operatingMode === "DESALINATION";

    const systemPrompt = `You are an expert AI Water Treatment & Desalination Engineering Controller specializing in high-tier Seawater Reverse Osmosis (RO) Desalination (operating at 55-80 bar, strict TDS compliance) and Heavy Industrial Wastewater Filtration Machines (removing heavy metals, acidic runoff, high turbidity, and organic pollutants).
Analyze the real-time sensor telemetry and operating mode to output:
1. System Status & Safety Assessment: Evaluate the overall system state (Optimal, Caution, Critical, Alarm).
2. Diagnostic Log: Explain what is happening in the system (e.g., coagulation failure, sand filter clog, membrane biofouling, or RO membrane tear/breach).
3. Recommended Control Parameters: Suggest concrete optimal adjustments for controls. If desalination mode, suggest chemical (antiscalant/chlorine) doses, and target operating pressures.
4. Active Safety Warnings: A list of any warnings or environmental compliance hazards.
5. Next Maintenance Prediction: Days remaining before required filter backwash, CIP chemical wash, carbon swap, or membrane replacement.`;

    const prompt = `Current Operational Mode: ${isDesal ? "Seawater Reverse Osmosis (RO) Desalination" : "Heavy Industrial Wastewater Filtration"}
Telemetry Data:
- Operating Status: ${telemetry.isPumpOn ? "Pump ACTIVE" : "Pump OFF"}
- Inflow Rate: ${telemetry.inflowRate} m³/h
- Outflow Flow Rate: ${telemetry.outflowRate} m³/h
- Water Temperature: ${telemetry.temperature} °C
- Dissolved Oxygen (DO): ${telemetry.dissolvedOxygen} mg/L
- Input Turbidity: ${telemetry.rawTurbidity} NTU
- Stage 3 Product Turbidity: ${telemetry.stage3Turbidity} NTU
- Wastewater/Feed pH: ${telemetry.ph}
- Chemical/Antiscalant Dose: ${telemetry.chemicalDose} mg/L
- Chemical/Coagulant Type: ${telemetry.coagulantType}
- Total Suspended Solids (TSS): ${telemetry.tss} mg/L
- Input TDS: ${isDesal ? "35,000 ppm (Seawater)" : `${telemetry.tds} ppm`}
- Product Permeate TDS: ${isDesal ? `${telemetry.tdsPermeate} ppm (target < 350)` : "N/A"}
- Operating Pressure: ${isDesal ? `${telemetry.filterPressure} bar (Normal: 55-80 bar, Emergency Cutoff: 82 bar)` : `${telemetry.filterPressure} psi (Normal: 10-22 psi)`}
- Membrane/Filter Health: ${telemetry.membraneHealth}%
- Membrane Tear/Breach Simulated: ${telemetry.membraneTearSimulated ? "YES (CRITICAL ANOMALY)" : "NO"}
- Heavy Metal Levels (ppm):
  * Lead (Pb): ${telemetry.heavyMetals.lead} ppm
  * Mercury (Hg): ${telemetry.heavyMetals.mercury} ppm
  * Cadmium (Cd): ${telemetry.heavyMetals.cadmium} ppm
- Active Control Mode: ${telemetry.aiControlMode ? "AI Automatic Override" : "Manual operator override"}

Anomalies / Special Rules to detect:
1. Membrane Breach (Tear): If Membrane Tear/Breach is simulated (YES) or there is a sudden spike in Product TDS (> 5,000 ppm in RO Desal mode) accompanied by a rapid drop in operating pressure, diagnose this immediately as a "RO Membrane Breach/Tear". Set status to 'CRITICAL', raise warnings, and outline step-by-step instructions in Indonesian to isolate the pressure vessel, stop feed, and replace membrane element.
2. High Pressure Hazard: If pressure is > 80 bar (Desal) or > 24 psi (Wastewater), diagnose as "Extreme Differential Pressure". Recommend immediate automated backwash or CIP chemical wash.
3. Biofouling/Organic Scaling: In Desal mode, if pressure increases slowly over 75 bar and product TDS slightly rises, diagnose as "RO Membrane Biofouling". Recommend a CIP Alkaline/Acid washing loop.

Generate a diagnostic report with optimized setpoints. Return output as a strictly structured JSON matching the specified schema. All diagnostics explanation/observations must be translated into Indonesian for localized operator assistance.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            systemStatus: {
              type: Type.STRING,
              description: "Must be one of: 'OPTIMAL', 'CAUTION', 'ALARM', 'CRITICAL'",
            },
            assessmentTitle: {
              type: Type.STRING,
              description: "A short status summary, e.g., 'Membrane RO Robek Terdeteksi' or 'Tekanan Filtrasi Kritis'",
            },
            efficiencyRating: {
              type: Type.NUMBER,
              description: "Estimated purification efficiency percentage (0 to 100)",
            },
            analysisSummary: {
              type: Type.STRING,
              description: "Detailed description of active processes and anomalies observed, in Indonesian.",
            },
            recommendedSetpoints: {
              type: Type.OBJECT,
              properties: {
                chemicalDose: { type: Type.NUMBER, description: "Suggested chemical/antiscalant dose in mg/L" },
                phAdjusterRate: { type: Type.NUMBER, description: "Suggested pH corrector flow in mL/min" },
                backwashTriggered: { type: Type.BOOLEAN, description: "Whether to execute a backwash/flushing cycle right now" },
                outflowValvePercent: { type: Type.NUMBER, description: "Outflow throttle percentage (0 to 100)" },
                systemPressureTarget: { type: Type.NUMBER, description: "Optimal operating pressure in bar (if Desal) or psi (if Wastewater)" },
              },
              required: ["chemicalDose", "phAdjusterRate", "backwashTriggered", "outflowValvePercent", "systemPressureTarget"],
            },
            warnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of safety, mechanical, or environmental compliance warning logs, in Indonesian.",
            },
            diagnostics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  parameter: { type: Type.STRING, description: "Metric name in Indonesian (e.g. Integritas Membran, Laju Alir)" },
                  status: { type: Type.STRING, description: "OK, Warn, Fail" },
                  observation: { type: Type.STRING, description: "What the AI noticed, in Indonesian" }
                },
                required: ["parameter", "status", "observation"]
              }
            },
            daysToNextMaintenance: {
              type: Type.INTEGER,
              description: "Estimated days to next required manual maintenance / filter swap"
            }
          },
          required: [
            "systemStatus",
            "assessmentTitle",
            "efficiencyRating",
            "analysisSummary",
            "recommendedSetpoints",
            "warnings",
            "diagnostics",
            "daysToNextMaintenance"
          ],
        },
      },
    });

    const resultText = response.text || "{}";
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("AI Diagnostics Endpoint Error:", error);
    res.status(500).json({ error: error.message || "Failed to process AI diagnostics" });
  }
});

// Endpoint: AI Filtration Advisor Chat
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { message, history, telemetry } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Assemble chat system rules injected with latest sensor data for context grounding
    const telemetryContext = telemetry ? `\n\n[Active Wastewater Telemetry context]:
- pH: ${telemetry.ph}
- Raw Turbidity: ${telemetry.rawTurbidity} NTU
- Stage 3 Turbidity: ${telemetry.stage3Turbidity} NTU
- Water Temperature: ${telemetry.temperature} °C
- Dissolved Oxygen (DO): ${telemetry.dissolvedOxygen} mg/L
- Outflow Flow Rate: ${telemetry.outflowRate} m³/h
- Chemical Dosing: ${telemetry.chemicalDose} mg/L
- Pressure: ${telemetry.filterPressure} psi
- Heavy Metals (ppm): Lead: ${telemetry.heavyMetals.lead}, Mercury: ${telemetry.heavyMetals.mercury}, Cadmium: ${telemetry.heavyMetals.cadmium}` : '';

    const systemInstruction = `You are an expert AI Filtration Automation system assistant.
You help operators manage wastewater filtration for heavy chemical and mineral runoff.
Answer professionally, offering chemical formulas, hydraulic solutions, filter backwashing guidance, and safety diagnostics.
Keep responses concise, scannable, and highly practical. Avoid fluff.${telemetryContext}`;

    // Reconstruct conversation history if provided
    const formattedContents = [];
    if (history && Array.isArray(history)) {
      for (const h of history) {
        formattedContents.push({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.content }]
        });
      }
    }
    formattedContents.push({ role: "user", parts: [{ text: message }] });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction,
      }
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("AI Chat Endpoint Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate chat reply" });
  }
});

// Handle Vite middleware static serving
async function setupServer() {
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
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

setupServer();
