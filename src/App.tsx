import React, { useState, useEffect, useRef } from "react";
import {
  Activity,
  Droplets,
  Zap,
  TrendingUp,
  Cpu,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  MessageSquare,
  Send,
  Sliders,
  Database,
  Layers,
  Thermometer,
  ShieldCheck,
  Info,
  Play,
  Pause,
  AlertCircle,
  Volume2,
  VolumeX,
  Radio,
  History,
  Power,
  Wrench,
  Sparkles,
  Filter,
  Waves,
  Clock
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  LineChart,
  Line,
  ReferenceLine,
  BarChart,
  Bar,
  Cell
} from "recharts";

// Interfaces
interface HeavyMetals {
  lead: number;      // safety limit < 0.05
  mercury: number;   // safety limit < 0.002
  cadmium: number;   // safety limit < 0.01
}

interface Telemetry {
  inflowRate: number;      // m³/h
  rawTurbidity: number;    // NTU
  stage1Turbidity: number; // Post-coagulant
  stage3Turbidity: number; // Post-filtration
  ph: number;
  chemicalDose: number;    // mg/L
  coagulantType: string;   // PAC, Alum, Ferric, Antiscalant
  tss: number;             // Total Suspended Solids
  tds: number;             // Total Dissolved Solids
  filterPressure: number;  // psi or bar
  heavyMetals: HeavyMetals;
  aiControlMode: boolean;
  temperature: number;      // °C (New!)
  dissolvedOxygen: number;  // mg/L (New!)
  outflowRate: number;      // m³/h (New!)
  // Desalination and health enhancements
  operatingMode?: "WASTEWATER" | "DESALINATION";
  membraneHealth?: number;
  membraneTearSimulated?: boolean;
  tdsPermeate?: number;
}

interface AIDiagnostics {
  systemStatus: "OPTIMAL" | "CAUTION" | "ALARM" | "CRITICAL";
  assessmentTitle: string;
  efficiencyRating: number;
  analysisSummary: string;
  recommendedSetpoints: {
    chemicalDose: number;
    phAdjusterRate: number;
    backwashTriggered: boolean;
    outflowValvePercent: number;
    systemPressureTarget: number;
  };
  warnings: string[];
  diagnostics: Array<{
    parameter: string;
    status: "OK" | "Warn" | "Fail";
    observation: string;
  }>;
  daysToNextMaintenance: number;
}

interface ChatMessage {
  role: "user" | "model";
  content: string;
  timestamp: string;
}

export default function App() {
  // ----------------------------------------------------------------
  // 1. Simulation States & Sliders
  // ----------------------------------------------------------------
  const [operatingMode, setOperatingMode] = useState<"WASTEWATER" | "DESALINATION">("WASTEWATER");
  const [membraneHealth, setMembraneHealth] = useState<number>(95.4); // Filter lifespan
  const [membraneTearSimulated, setMembraneTearSimulated] = useState<boolean>(false); // Membrane breach anomaly
  const [isFlushValveOpen, setIsFlushValveOpen] = useState<boolean>(false); // Flush valve state
  const [flushTimeRemaining, setFlushTimeRemaining] = useState<number>(0); // countdown
  const [cipState, setCipState] = useState<"IDLE" | "ACID_WASH" | "ALKALINE_WASH" | "RINSING" | "COMPLETED">("IDLE");
  const [cipProgress, setCipProgress] = useState<number>(0);
  const [scheduleEnabled, setScheduleEnabled] = useState<boolean>(false);
  const [systemHour, setSystemHour] = useState<number>(10); // Simulated hour of day (0-23)
  const [tdsPermeate, setTdsPermeate] = useState<number>(285); // Output TDS for Desalination

  const [inflowRate, setInflowRate] = useState<number>(120); // m³/h
  const [chemicalDose, setChemicalDose] = useState<number>(25); // mg/L
  const [coagulantType, setCoagulantType] = useState<string>("PAC"); // PAC, Alum, Ferric, Antiscalant
  const [phAdjusterFlow, setPhAdjusterFlow] = useState<number>(15); // mL/min (Neutralizer)
  const [heavyMetalsInfluent, setHeavyMetalsInfluent] = useState<number>(1.2); // Factor of pollution multiplier
  const [rawTurbidityBase, setRawTurbidityBase] = useState<number>(180); // Base incoming NTU
  const [rawTemperature, setRawTemperature] = useState<number>(28); // °C (New raw input)
  const [rawDOBase, setRawDOBase] = useState<number>(6.5); // mg/L (New raw input)
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  
  // Audio Alert System States
  const [isVoiceAlertEnabled, setIsVoiceAlertEnabled] = useState<boolean>(true);
  const [isSirenEnabled, setIsSirenEnabled] = useState<boolean>(true);
  const [lastSpokenTime, setLastSpokenTime] = useState<{[key: string]: number}>({});

  // Backwash process state
  const [isBackwashing, setIsBackwashing] = useState<boolean>(false);
  const [backwashProgress, setBackwashProgress] = useState<number>(0);
  const [isPumpOn, setIsPumpOn] = useState<boolean>(true);
  const [backwashPhase, setBackwashPhase] = useState<"IDLE" | "PUMP_STOPPING" | "FLUSHING" | "PUMP_STARTING">("IDLE");
  const [isAutoBackwashEnabled, setIsAutoBackwashEnabled] = useState<boolean>(true);

  interface BackwashEvent {
    id: string;
    time: string;
    timestamp: string;
    duration: string;
    pressureBefore: number;
    triggerType: "Otomatis" | "Manual" | "AI";
  }

  const [backwashHistory, setBackwashHistory] = useState<BackwashEvent[]>([
    { id: "bw-1", time: "06:15", timestamp: "06:15:30", duration: "25s", pressureBefore: 23.4, triggerType: "Otomatis" },
    { id: "bw-2", time: "06:38", timestamp: "06:38:12", duration: "25s", pressureBefore: 22.8, triggerType: "Manual" }
  ]);

  // Dynamic Calculated Sensor values
  const [sensorData, setSensorData] = useState<Telemetry>({
    inflowRate: 120,
    rawTurbidity: 180,
    stage1Turbidity: 45,
    stage3Turbidity: 1.2,
    ph: 7.2,
    chemicalDose: 25,
    coagulantType: "PAC",
    tss: 220,
    tds: 850,
    filterPressure: 14.5,
    heavyMetals: { lead: 0.12, mercury: 0.004, cadmium: 0.02 },
    aiControlMode: false,
    temperature: 28,
    dissolvedOxygen: 6.5,
    outflowRate: 118
  });

  // Telemetry History for Graphing
  const [history, setHistory] = useState<Array<any>>([]);

  // System alerts & event logs
  const [logs, setLogs] = useState<Array<{ id: string; time: string; msg: string; type: "info" | "warn" | "success" | "alert" }>>([
    { id: "1", time: "06:00:00", msg: "Wastewater plant automation online.", type: "info" },
    { id: "2", time: "06:00:05", msg: "AI Controller module calibrated to heavy metal treatment.", type: "success" }
  ]);

  // ----------------------------------------------------------------
  // 2. AI Autopilot Mode & Diagnostics States
  // ----------------------------------------------------------------
  const [aiControlMode, setAiControlMode] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [aiReport, setAiReport] = useState<AIDiagnostics | null>({
    systemStatus: "OPTIMAL",
    assessmentTitle: "Standard Filtration Loop Stable",
    efficiencyRating: 98.4,
    analysisSummary: "System is operating within expected nominal boundaries. Coagulation chemistry is well balanced. pH is stable within standard discharge compliance guidelines.",
    recommendedSetpoints: {
      chemicalDose: 24.5,
      phAdjusterRate: 14.2,
      backwashTriggered: false,
      outflowValvePercent: 85,
      systemPressureTarget: 14.0
    },
    warnings: [],
    diagnostics: [
      { parameter: "pH Stability", status: "OK", observation: "pH is at 7.2. Safe for chemical precipitation." },
      { parameter: "Turbidity Settling", status: "OK", observation: "Post-filter turbidity is 1.2 NTU, below compliance cap." },
      { parameter: "Pressure Differential", status: "OK", observation: "14.5 psi is well below the 25.0 psi wash threshold." }
    ],
    daysToNextMaintenance: 14
  });

  // Chatbot states
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "model",
      content: "Halo! Saya adalah Asisten AI Sistem Filtrasi Limbah Berat Anda. Saya memantau parameter koagulasi, logam berat, pH, dan tekanan filter secara real-time. Ada yang bisa saya bantu optimalkan hari ini?",
      timestamp: "06:00:00"
    }
  ]);
  const [chatInput, setChatInput] = useState<string>("");
  const [isChatSending, setIsChatSending] = useState<boolean>(false);

  // Active highlighted diagram stage
  const [activeStage, setActiveStage] = useState<number>(1);

  // Ref to hold current state to prevent stale intervals
  const telemetryRef = useRef<Telemetry>(sensorData);
  useEffect(() => {
    telemetryRef.current = sensorData;
  }, [sensorData]);

  // ----------------------------------------------------------------
  // Audio Synthesis & Speech Warning functions
  // ----------------------------------------------------------------
  const playSirenBeep = () => {
    if (!isSirenEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "sine";

      osc1.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
      osc2.frequency.setValueAtTime(440, audioCtx.currentTime); // A4

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.6);

      osc1.start();
      osc2.start();
      osc1.stop(audioCtx.currentTime + 0.6);
      osc2.stop(audioCtx.currentTime + 0.6);
    } catch (err) {
      console.warn("Audio Context blocked or not supported", err);
    }
  };

  const speakAlert = (text: string, key: string) => {
    if (!isVoiceAlertEnabled) return;
    const now = Date.now();
    const lastTime = lastSpokenTime[key] || 0;
    // Debounce speech alerts for 25 seconds to prevent overlapping chatter
    if (now - lastTime < 25000) return;

    try {
      // Cancel previous speech if any to avoid stacking up
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "id-ID"; // Indonesian voice guidance
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find(v => v.lang.startsWith("id") || v.lang.includes("ID"));
      if (idVoice) utterance.voice = idVoice;
      utterance.rate = 1.0; 
      window.speechSynthesis.speak(utterance);
      setLastSpokenTime(prev => ({ ...prev, [key]: now }));
    } catch (err) {
      console.warn("TTS engine failed:", err);
    }
  };

  // Uji Suara AI (Manual Trigger)
  const testAIVoice = () => {
    speakAlert("Sistem alarm suara kendali filtrasi limbah berat aktif dan berfungsi dengan normal.", "test");
    playSirenBeep();
    addLog("Pengujian fungsi audio beep dan notifikasi suara AI berhasil dijalankan.", "info");
  };

  // ----------------------------------------------------------------
  // 3. Real-time Simulation Engine Loop
  // ----------------------------------------------------------------
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isSimulating && !isBackwashing && cipState === "IDLE") {
      interval = setInterval(() => {
        // Generate minor random fluctuations in inflow and input water chemistry
        const drift = (Math.random() - 0.5) * 4;
        
        // Energy Scheduling: Throttles load to 50% during simulated peak hours (08:00 - 22:00) to optimize tariffs
        let targetInflow = inflowRate;
        if (scheduleEnabled && (systemHour >= 8 && systemHour < 22)) {
          targetInflow = inflowRate * 0.5;
        }

        const currentInflow = isPumpOn ? Math.max(10, targetInflow + drift) : 0;
        const isDesal = operatingMode === "DESALINATION";

        // Coagulation, Settling, and chemical dose calculations
        // Wastewater: PAC / Alum dosage model. Desalination: Antiscalant dose model.
        const idealDose = isDesal ? 6.5 : (rawTurbidityBase * 0.14) + (heavyMetalsInfluent * 8);
        
        // If AI autopilot is on, it continuously optimizes chemical feed values
        let activeChemicalDose = chemicalDose;
        let activePhAdjusterFlow = phAdjusterFlow;
        if (aiControlMode) {
          activeChemicalDose = isDesal ? 6.2 : parseFloat(idealDose.toFixed(1));
          activePhAdjusterFlow = isDesal ? 5.0 : parseFloat(((currentInflow * 0.12) * (1.8 - heavyMetalsInfluent * 0.4)).toFixed(1));
        }

        const doseDiscrepancy = Math.abs(activeChemicalDose - idealDose);
        
        // Stage 1 Turbidity (Post-Chemical Mixer)
        const s1Turb = Math.max(12, 10 + (doseDiscrepancy * 1.5) + (rawTurbidityBase * 0.08));

        // pH Adjustment Model
        const idealPhAdjuster = (currentInflow * 0.12) * (1.8 - heavyMetalsInfluent * 0.4);
        const phShift = (activePhAdjusterFlow - idealPhAdjuster) * 0.15;
        const currentPh = Math.max(2.1, Math.min(12.5, 6.8 + phShift + (Math.random() - 0.5) * 0.1));

        // Membrane/Filter Degradation Model (Health)
        // Antiscalant protects the membrane in Desal mode. Low dose (< 4.5 mg/L) causes 8x faster scaling/biofouling.
        const isAntiscalantLow = isDesal && activeChemicalDose < 4.5;
        const healthDegradation = isPumpOn 
          ? (isDesal ? (isAntiscalantLow ? 0.22 : 0.015) : 0.008) 
          : 0;
        const nextHealth = Math.max(12.0, parseFloat((membraneHealth - healthDegradation).toFixed(2)));

        // Pressure Dynamics
        let pressureIncrement = (s1Turb * currentInflow * 0.00003);
        let desalPressureIncrement = isAntiscalantLow ? 0.35 : 0.03; // biofouling increases feed pressure dramatically

        let nextPressureVal = sensorData.filterPressure;
        if (isDesal) {
          // Desalination High-Pressure (bar)
          if (isPumpOn) {
            const desalBasePressure = 62 + (currentInflow * 0.04) + (100 - nextHealth) * 0.18;
            nextPressureVal = parseFloat(Math.min(95.0, desalBasePressure + desalPressureIncrement).toFixed(2));
          } else {
            nextPressureVal = 0;
          }
        } else {
          // Wastewater filter bed pressure (psi)
          if (isPumpOn) {
            nextPressureVal = parseFloat(Math.min(30.0, sensorData.filterPressure + pressureIncrement).toFixed(2));
          } else {
            nextPressureVal = 0;
          }
        }

        // Filtration performance (Stage 3 turbidity / Permeate TDS)
        const filterPerformanceMultiplier = (currentPh >= 6.5 && currentPh <= 8.5) ? 1.0 : 1.8;
        const pressureClogFactor = !isDesal && nextPressureVal > 22 ? (nextPressureVal - 20) * 1.5 : 1.0;
        
        let s3Turb = Math.max(0.1, (s1Turb * 0.02) * filterPerformanceMultiplier * pressureClogFactor + (Math.random() * 0.05));
        let activeTdsPermeate = tdsPermeate;

        if (isDesal) {
          if (membraneTearSimulated) {
            activeTdsPermeate = parseFloat((12450 + (Math.random() - 0.5) * 150).toFixed(0)); // massive salt passage
            nextPressureVal = 11.2; // sudden delta pressure drop
            s3Turb = 14.5; // turbidity leak
          } else {
            const separationEfficiency = nextHealth / 100;
            const baselineTdsOut = 35000 * (1 - 0.993 * separationEfficiency); // ~99.3% standard separation
            const phEffect = (currentPh < 6.0 || currentPh > 8.5) ? 1.55 : 1.0;
            activeTdsPermeate = parseFloat(Math.max(92, baselineTdsOut * phEffect + (Math.random() - 0.5) * 10).toFixed(0));
            s3Turb = parseFloat(Math.max(0.04, 0.09 - (nextHealth * 0.0004) + (Math.random() * 0.01)).toFixed(2));
          }
        } else {
          if (membraneTearSimulated) {
            s3Turb = 45.4; // heavy metals and flocs escape
            nextPressureVal = 4.1; // pressure drop
          }
        }

        // Heavy metals absorption
        const removalFactor = Math.max(0.02, 0.1 - (activeChemicalDose * 0.003));
        const lead = Math.max(0.001, (0.15 * heavyMetalsInfluent * removalFactor) + (Math.random() * 0.002));
        const mercury = Math.max(0.0001, (0.006 * heavyMetalsInfluent * removalFactor) + (Math.random() * 0.0001));
        const cadmium = Math.max(0.0005, (0.025 * heavyMetalsInfluent * removalFactor) + (Math.random() * 0.0005));

        const currentTss = Math.max(5, s1Turb * 4 + (Math.random() * 5));
        const currentTds = Math.max(100, 850 + (rawTurbidityBase * 0.5) - (activeChemicalDose * 1.5));

        // Update health states
        setMembraneHealth(nextHealth);
        if (isDesal) {
          setTdsPermeate(activeTdsPermeate);
        }

        // Safe Backwash Triggers via AI
        if (aiReport?.recommendedSetpoints?.backwashTriggered && !isDesal) {
          if (!isBackwashing && backwashPhase === "IDLE") {
            addLog("Rekomendasi AI terdeteksi: Memulai siklus Backwash otomatis...", "success");
            triggerBackwash("AI");
          }
        }

        // Temperature & Dissolved Oxygen
        const currentTemp = parseFloat((rawTemperature + (Math.random() - 0.5) * 0.3).toFixed(1));
        const currentDo = parseFloat(Math.max(0.1, Math.min(14.0, rawDOBase - (currentTemp * 0.06) - (s1Turb * 0.012) + (Math.random() - 0.5) * 0.2)).toFixed(2));
        
        // Outflow Recovery rate
        let currentOutflow = 0;
        if (isPumpOn) {
          if (isDesal) {
            const recoveryRatio = (nextHealth / 100) * 0.45; // ~45% standard seawater recovery
            currentOutflow = parseFloat(Math.max(0, currentInflow * recoveryRatio).toFixed(1));
          } else {
            currentOutflow = parseFloat(Math.max(0, currentInflow * (1 - (nextPressureVal > 22 ? (nextPressureVal - 20) * 0.038 : 0.012))).toFixed(1));
          }
        }

        // Build telemetry telemetry
        const updatedTelemetry: Telemetry = {
          inflowRate: parseFloat(currentInflow.toFixed(1)),
          rawTurbidity: isPumpOn ? parseFloat((rawTurbidityBase + (Math.random() - 0.5) * 5).toFixed(1)) : 0,
          stage1Turbidity: isPumpOn ? parseFloat(s1Turb.toFixed(1)) : 0,
          stage3Turbidity: isPumpOn ? parseFloat(s3Turb.toFixed(2)) : 0,
          ph: isPumpOn ? parseFloat(currentPh.toFixed(2)) : 7.0,
          chemicalDose: isPumpOn ? parseFloat(activeChemicalDose.toFixed(1)) : 0,
          coagulantType: isDesal ? "Antiscalant" : coagulantType,
          tss: isPumpOn ? Math.floor(currentTss) : 0,
          tds: isPumpOn ? (isDesal ? 35000 : Math.floor(currentTds)) : 0,
          filterPressure: parseFloat(nextPressureVal.toFixed(2)),
          heavyMetals: {
            lead: isPumpOn ? parseFloat(lead.toFixed(4)) : 0,
            mercury: isPumpOn ? parseFloat(mercury.toFixed(5)) : 0,
            cadmium: isPumpOn ? parseFloat(cadmium.toFixed(4)) : 0
          },
          aiControlMode,
          temperature: currentTemp,
          dissolvedOxygen: currentDo,
          outflowRate: isPumpOn ? currentOutflow : 0,
          operatingMode,
          membraneHealth: nextHealth,
          membraneTearSimulated,
          tdsPermeate: isDesal ? activeTdsPermeate : undefined
        };

        setSensorData(updatedTelemetry);

        // Update Charts History
        setHistory(prev => {
          const timestamp = new Date().toLocaleTimeString();
          const rawTurb = updatedTelemetry.rawTurbidity;
          const newHistory = [...prev, {
            time: timestamp.substring(3),
            turbidity: updatedTelemetry.stage3Turbidity,
            ph: updatedTelemetry.ph,
            pressure: updatedTelemetry.filterPressure,
            efficiency: isDesal 
              ? parseFloat((100 - (activeTdsPermeate / 35000) * 100).toFixed(2))
              : (rawTurb > 0 ? parseFloat((100 - (updatedTelemetry.stage3Turbidity / rawTurb) * 100).toFixed(2)) : 100),
            lead: updatedTelemetry.heavyMetals.lead,
            temperature: updatedTelemetry.temperature,
            do: updatedTelemetry.dissolvedOxygen,
            tdsPermeate: isDesal ? activeTdsPermeate : undefined,
            membraneHealth: nextHealth
          }];
          if (newHistory.length > 15) {
            newHistory.shift();
          }
          return newHistory;
        });

        // ------------------ DETEKSI ANOMALI & SIRENE BAHAYA SUARA ------------------
        if (isPumpOn) {
          // Membrane Tear (Catastrophic Breach Anomaly)
          if (membraneTearSimulated) {
            addLog(`SIRIUS CRITICAL ALARM: Kebocoran fisik membran RO terdeteksi! TDS Permeate melonjak ke ${activeTdsPermeate} ppm.`, "alert");
            speakAlert("Bahaya kritis. Robekan membran penukar ion terdeteksi. Segera isolasi bejana tekanan tinggi dan hentikan operasi kompresor.", "membrane_tear_voice");
            playSirenBeep();
          }

          // pH warning
          if (currentPh < 6.5 || currentPh > 8.5) {
            addLog(`Nilai keasaman pH terganggu! pH saat ini: ${currentPh.toFixed(2)} (Batas regulasi: 6.5-8.5).`, "warn");
            speakAlert(`Peringatan. Kadar pH terdeteksi tidak stabil pada nilai ${currentPh.toFixed(2)}.`, "ph");
            playSirenBeep();
          }

          // Mode-Specific Pressure Alarms
          if (isDesal) {
            if (nextPressureVal > 82.0) {
              addLog(`TEKANAN BOOSTER RO EKSTREM (${nextPressureVal.toFixed(1)} bar). Katup darurat terpicu, mematikan pompa sistem!`, "alert");
              speakAlert("Bahaya. Tekanan sistem reverse osmosis melampaui batas kritis delapan puluh dua bar. Shutdown pompa utama diaktifkan.", "pressure_cutoff");
              playSirenBeep();
              setIsPumpOn(false); // emergency shutdown
            } else if (nextPressureVal > 78.0) {
              addLog(`Tekanan umpan membran RO tinggi: ${nextPressureVal.toFixed(1)} bar. Risiko biofouling terdeteksi.`, "warn");
              speakAlert("Peringatan. Tekanan saringan membran desalinasi tinggi. Rekomendasi siklus pembersihan kimia.", "pressure_high_desal");
              playSirenBeep();
            }
          } else {
            if (nextPressureVal > 28.0) {
              addLog(`TEKANAN SAND FILTER EKSTREM (${nextPressureVal.toFixed(1)} psi). Pompa utama dimatikan otomatis!`, "alert");
              speakAlert("Bahaya. Tekanan saringan pasir melampaui batas kritis dua puluh delapan p s i. Pompa dihentikan otomatis.", "pressure_cutoff");
              playSirenBeep();
              setIsPumpOn(false); // emergency shutdown
            } else if (nextPressureVal > 22.0) {
              addLog(`Tekanan bed penyaring sangat tinggi: ${nextPressureVal.toFixed(1)} psi. Diperlukan proses Backwash!`, "alert");
              speakAlert(`Peringatan. Tekanan filter terlalu tinggi sebesar ${nextPressureVal.toFixed(1)} p s i. Segera lakukan pembersihan balik.`, "pressure");
              playSirenBeep();

              if (isAutoBackwashEnabled && !isBackwashing && backwashPhase === "IDLE") {
                addLog("Sistem mendeteksi tekanan tinggi (>22 psi). Memulai siklus Backwash otomatis...", "success");
                triggerBackwash("Otomatis");
              }
            }
          }

          // Heavy metal warning
          if (!isDesal && lead > 0.05) {
            addLog(`Kandungan timbal (Pb) outlet melanggar standar baku: ${lead.toFixed(3)} ppm.`, "alert");
            speakAlert(`Bahaya! Konsentrasi racun logam berat timbal terdeteksi kritis sebesar ${lead.toFixed(3)} ppm.`, "metals");
            playSirenBeep();
          }

          // Turbidity warning
          const alertLimit = isDesal ? 1.0 : 5.0;
          if (s3Turb > alertLimit) {
            addLog(`Tingkat kekeruhan air hasil tinggi: ${s3Turb.toFixed(2)} NTU. Kualitas produk menurun.`, "alert");
            speakAlert(`Peringatan. Kekeruhan hasil filtrasi melebihi batas kepatuhan lingkungan sebesar ${s3Turb.toFixed(1)} n t u.`, "turbidity");
            playSirenBeep();
          }

          // Dissolved Oxygen
          if (currentDo < 3.0) {
            addLog(`Oksigen terlarut (DO) rendah: ${currentDo} mg/L! Risiko melanggar standar baku mutu perairan umum.`, "warn");
            speakAlert(`Perhatian. Kadar oksigen terlarut dalam air menurun sebesar ${currentDo} miligram per liter.`, "do");
            playSirenBeep();
          }
        }
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [
    isSimulating,
    operatingMode,
    inflowRate,
    chemicalDose,
    coagulantType,
    phAdjusterFlow,
    heavyMetalsInfluent,
    rawTurbidityBase,
    rawTemperature,
    rawDOBase,
    isBackwashing,
    sensorData,
    aiControlMode,
    isSirenEnabled,
    isVoiceAlertEnabled,
    isPumpOn,
    backwashPhase,
    isAutoBackwashEnabled,
    membraneHealth,
    membraneTearSimulated,
    cipState,
    scheduleEnabled,
    systemHour,
    tdsPermeate
  ]);

  // ----------------------------------------------------------------
  // 4. Automated Auxiliary Control Timers (Flushing, Scheduling & CIP)
  // ----------------------------------------------------------------
  
  // Track pump changes to trigger 60-second Clean Water Flush Valve automatically on shutdown
  const [prevIsPumpOn, setPrevIsPumpOn] = useState<boolean>(true);
  useEffect(() => {
    if (prevIsPumpOn && !isPumpOn) {
      setIsFlushValveOpen(true);
      setFlushTimeRemaining(60);
      addLog("Keamanan Terpicu: Pompa berhenti. Katup pembilasan otomatis (Flush Valve) terbuka 60 detik untuk mencegah scaling/penyumbatan.", "warn");
      speakAlert("Sistem pompa berhenti. Katup pembilasan otomatis diaktifkan selama enam puluh detik.", "auto_flush_on");
    }
    setPrevIsPumpOn(isPumpOn);
  }, [isPumpOn, prevIsPumpOn]);

  // Flush Valve countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isFlushValveOpen && flushTimeRemaining > 0) {
      timer = setInterval(() => {
        setFlushTimeRemaining(prev => {
          if (prev <= 1) {
            setIsFlushValveOpen(false);
            addLog("Pembersihan katup selesai. Katup pembilasan otomatis (Flush Valve) ditutup.", "success");
            speakAlert("Proses pembilasan katup selesai.", "auto_flush_off");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isFlushValveOpen, flushTimeRemaining]);

  // Simulated day/night clock for energy scheduling simulation (1 hour every 5 seconds)
  useEffect(() => {
    let clockInterval: NodeJS.Timeout;
    if (isSimulating) {
      clockInterval = setInterval(() => {
        setSystemHour(prev => (prev + 1) % 24);
      }, 5000);
    }
    return () => clearInterval(clockInterval);
  }, [isSimulating]);

  // Clean-In-Place (CIP) automated multi-stage washing loop
  const triggerCIP = () => {
    if (cipState !== "IDLE") return;
    setIsPumpOn(false);
    setCipState("ACID_WASH");
    setCipProgress(1);
    addLog("Sistem Clean-In-Place (CIP) dimulai otomatis. Siklus 1: Pembasuhan Asam (Acid Wash) untuk menghilangkan endapan garam...", "info");
    speakAlert("Proses pembersihan di tempat aktif. Siklus pencucian asam dimulai.", "cip_acid_start");
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cipState !== "IDLE" && cipState !== "COMPLETED") {
      timer = setInterval(() => {
        setCipProgress(prev => {
          const next = prev + 5;
          if (next >= 100) {
            clearInterval(timer);
            setMembraneHealth(100);
            setCipState("COMPLETED");
            addLog("Pembersihan kimia di tempat (CIP) selesai dengan sukses! Integritas membran pulih 100%.", "success");
            speakAlert("Pembersihan kimia selesai. Integritas membran pulih seratus persen.", "cip_completed");
            setTimeout(() => {
              setCipState("IDLE");
              setCipProgress(0);
            }, 3000);
            return 100;
          }

          // Cycle transitions
          if (next < 35) {
            if (cipState !== "ACID_WASH") setCipState("ACID_WASH");
          } else if (next < 70) {
            if (cipState !== "ALKALINE_WASH") {
              setCipState("ALKALINE_WASH");
              addLog("Siklus CIP 2: Pembasuhan Alkali (Alkaline Wash) diaktifkan untuk melarutkan materi organik...", "info");
              speakAlert("Siklus pencucian alkali diaktifkan.", "cip_alk_start");
            }
          } else {
            if (cipState !== "RINSING") {
              setCipState("RINSING");
              addLog("Siklus CIP 3: Pembilasan Air Murni (Pure Water Rinse) diaktifkan untuk menghilangkan residu kimia...", "info");
              speakAlert("Siklus pembilasan air murni diaktifkan.", "cip_rinse_start");
            }
          }
          return next;
        });
      }, 800);
    }
    return () => clearInterval(timer);
  }, [cipState]);

  // ----------------------------------------------------------------
  // 5. AI Autopilot Automation Logic
  // ----------------------------------------------------------------
  // Automatically query AI diagnostics and apply recommendations if AI Mode is Enabled
  useEffect(() => {
    let aiInterval: NodeJS.Timeout;
    if (aiControlMode && isSimulating) {
      // Periodic auto-diagnostic query to trigger parameters optimization
      aiInterval = setInterval(() => {
        triggerAIDiagnostics(true);
      }, 5000);
    }
    return () => clearInterval(aiInterval);
  }, [aiControlMode, sensorData, isSimulating]);

  // Function to request server-side AI analysis
  const triggerAIDiagnostics = async (applyParameters = false) => {
    if (isAnalyzing) return;
    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/ai/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telemetry: telemetryRef.current })
      });
      if (!response.ok) {
        throw new Error("Server error during AI telemetry audit");
      }
      const report: AIDiagnostics = await response.json();
      setAiReport(report);

      // Log the AI feedback
      addLog(`AI Diagnostic completed: system status evaluated as ${report.systemStatus} (${report.assessmentTitle}).`, "info");

      // Auto control mechanism
      if (applyParameters || aiControlMode) {
        // Automatically inject adjusted dosing values, ph adjuster, etc to mimic hardware control
        setChemicalDose(parseFloat(report.recommendedSetpoints.chemicalDose.toFixed(1)));
        setPhAdjusterFlow(parseFloat(report.recommendedSetpoints.phAdjusterRate.toFixed(1)));
        
        if (report.recommendedSetpoints.backwashTriggered && !isBackwashing) {
          addLog("AI automation triggered self-cleaning backwash sequence.", "success");
          triggerBackwash();
        }
      }
    } catch (err: any) {
      console.error(err);
      addLog("AI control loop failed to contact diagnostics API.", "warn");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Helper to append a notification logs
  const addLog = (msg: string, type: "info" | "warn" | "success" | "alert") => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => {
      // Prevent rapid identical duplicate logs
      if (prev.length > 0 && prev[prev.length - 1].msg === msg) return prev;
      const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const next = [...prev, { id: uniqueId, time, msg, type }];
      if (next.length > 40) next.shift();
      return next;
    });
  };

  // Backwash sequence simulation
  const triggerBackwash = (triggerType: "Otomatis" | "Manual" | "AI" = "Manual") => {
    if (isBackwashing || backwashPhase !== "IDLE") return;

    setBackwashPhase("PUMP_STOPPING");
    setIsPumpOn(false);
    
    // Immediately set raw water flow rates to 0 in sensor data
    setSensorData(current => ({
      ...current,
      inflowRate: 0,
      outflowRate: 0,
      stage1Turbidity: 0,
      stage3Turbidity: 0
    }));

    addLog(`[Siklus Backwash] Mematikan pompa utama penarik air dari sumber sebelum pencucian balik dimulai...`, "info");
    speakAlert("Siklus pencucian balik dipicu. Mematikan pompa utama air baku.", "backwash_start");
    playSirenBeep();

    // 2-second delay to simulate the pump fully stopping
    setTimeout(() => {
      setBackwashPhase("FLUSHING");
      setIsBackwashing(true);
      setBackwashProgress(1);

      const timestamp = new Date().toLocaleTimeString().substring(3); // mm:ss
      const fullTime = new Date().toLocaleTimeString();
      setBackwashHistory(prev => [
        ...prev,
        {
          id: `bw-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          time: timestamp,
          timestamp: fullTime,
          duration: "25s",
          pressureBefore: sensorData.filterPressure,
          triggerType
        }
      ]);

      addLog(`[Siklus Backwash] Pompa utama telah mati. Kran pencucian balik dibuka, memulai flushing media filter...`, "info");
      speakAlert("Pompa utama berhasil dinonaktifkan. Memulai pencucian balik filter.", "backwash_flushing");

      const interval = setInterval(() => {
        setBackwashProgress(prev => {
          const nextProgress = prev + 10;
          
          // Gradually reduce filter pressure during flushing to simulate de-clogging
          setSensorData(current => ({
            ...current,
            inflowRate: 0,
            outflowRate: 0,
            stage1Turbidity: 0,
            stage3Turbidity: 0,
            ph: 7.0,
            filterPressure: parseFloat(Math.max(8.2, current.filterPressure - 1.4).toFixed(2))
          }));

          if (nextProgress >= 100) {
            clearInterval(interval);
            setIsBackwashing(false);
            setBackwashProgress(0);
            
            setSensorData(current => ({
              ...current,
              filterPressure: 8.2,
              inflowRate: 0,
              outflowRate: 0,
              stage1Turbidity: 0,
              stage3Turbidity: 0
            }));
            
            setBackwashPhase("PUMP_STARTING");
            addLog(`[Siklus Backwash] Pembilasan filter selesai. Memulai penyalaan kembali pompa utama air baku...`, "info");
            speakAlert("Pencucian balik selesai. Mengaktifkan kembali pompa utama air baku.", "backwash_restart");

            // 2-second delay to restart the pump completely and return to idle
            setTimeout(() => {
              setIsPumpOn(true);
              setBackwashPhase("IDLE");
              addLog(`[Siklus Backwash] Pompa utama aktif sepenuhnya. Operasi filtrasi kembali berjalan normal.`, "success");
              speakAlert("Sistem normal. Pompa utama aktif kembali.", "backwash_completed");
            }, 2000);

            return 0;
          }
          return nextProgress;
        });
      }, 400); // 4 seconds total flush time
    }, 2000);
  };

  // ----------------------------------------------------------------
  // 5. Conversational Expert Chat Integration
  // ----------------------------------------------------------------
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || isChatSending) return;

    const userMsg: ChatMessage = {
      role: "user",
      content: chatInput,
      timestamp: new Date().toLocaleTimeString().substring(0, 8)
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setIsChatSending(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg.content,
          history: chatMessages.map(m => ({ role: m.role, content: m.content })),
          telemetry: sensorData
        })
      });

      if (!response.ok) throw new Error("Chat assistant server error");
      const data = await response.json();

      const aiReply: ChatMessage = {
        role: "model",
        content: data.reply || "Maaf, saya tidak dapat memproses tanggapan tersebut.",
        timestamp: new Date().toLocaleTimeString().substring(0, 8)
      };
      setChatMessages(prev => [...prev, aiReply]);
    } catch (err: any) {
      console.error(err);
      setChatMessages(prev => [
        ...prev,
        {
          role: "model",
          content: "Gangguan koneksi sistem AI. Silakan coba kembali sesaat lagi.",
          timestamp: new Date().toLocaleTimeString().substring(0, 8)
        }
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  // Quick Chat triggers
  const sendQuickPrompt = (promptText: string) => {
    setChatInput(promptText);
  };

  // Get current status colors for aesthetics
  const getStatusColor = (status: string) => {
    switch (status) {
      case "OPTIMAL":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";
      case "CAUTION":
        return "text-amber-400 bg-amber-500/10 border-amber-500/30";
      case "ALARM":
      case "CRITICAL":
        return "text-rose-500 bg-rose-500/10 border-rose-500/30";
      default:
        return "text-gray-400 bg-gray-500/10 border-gray-500/30";
    }
  };

  // AI Active Trouble & Alarm Mitigation System
  const activeIssues: Array<{
    id: string;
    parameter: string;
    value: string;
    limit: string;
    severity: "warn" | "alert";
    desc: string;
    remedy: string;
  }> = [];

  const isDesal = operatingMode === "DESALINATION";

  if (isPumpOn) {
    // 1. Membrane Physical Integrity Check (Tear / Breach)
    if (membraneTearSimulated) {
      activeIssues.push({
        id: "membrane-tear",
        parameter: isDesal ? "Kerusakan Integritas Membran RO (Tear)" : "Kebocoran Media Saringan (Breach)",
        value: isDesal ? `${tdsPermeate} ppm (TDS Out)` : `${sensorData.stage3Turbidity} NTU`,
        limit: isDesal ? "< 350 ppm" : "< 5.0 NTU",
        severity: "alert",
        desc: "Struktur membran mengalami robekan fisik kation-anion atau keretakan elemen pressure vessel.",
        remedy: "Segera nonaktifkan pompa pendorong bertekanan tinggi, isolasi bejana membran, dan ganti elemen filter."
      });
    }

    // 2. pH Limits
    if (sensorData.ph < 6.5) {
      activeIssues.push({
        id: "ph-low",
        parameter: "Kepatuhan pH Rendah (Asam)",
        value: `${sensorData.ph}`,
        limit: "6.5 - 8.5",
        severity: "warn",
        desc: isDesal ? "Kadar pH air laut masuk terlalu asam, mengurangi efisiensi pemisahan garam." : "Sistem air limbah terlalu asam. Laju injeksi neutralizer (alkali) lambat.",
        remedy: "Tingkatkan laju injeksi penetral pH hingga mencapai kisaran optimal 20 - 30 mL/min."
      });
    } else if (sensorData.ph > 8.5) {
      activeIssues.push({
        id: "ph-high",
        parameter: "Kepatuhan pH Tinggi (Basa)",
        value: `${sensorData.ph}`,
        limit: "6.5 - 8.5",
        severity: "warn",
        desc: "Laju injeksi alkali penetral berlebihan sehingga melampaui batas kepatuhan mutu air.",
        remedy: "Turunkan laju injeksi penetral pH hingga kisaran 4 - 8 mL/min."
      });
    }

    // 3. Operating Pressure limits (psi vs bar)
    if (isDesal) {
      if (sensorData.filterPressure > 78.0) {
        activeIssues.push({
          id: "pressure-high-desal",
          parameter: "Tekanan Booster RO Kritis",
          value: `${sensorData.filterPressure.toFixed(1)} bar`,
          limit: "< 78.0 bar",
          severity: "alert",
          desc: "Akumulasi kristal kalsium dan kerak mineral menyumbat pori membran reverse osmosis.",
          remedy: "Segera jalankan siklus pencucian kimia Clean-In-Place (CIP) otomatis."
        });
      }
    } else {
      if (sensorData.filterPressure > 22.0) {
        activeIssues.push({
          id: "pressure-high-wastewater",
          parameter: "Tekanan Filter Sangat Tinggi",
          value: `${sensorData.filterPressure.toFixed(1)} psi`,
          limit: "< 22.0 psi",
          severity: "alert",
          desc: "Sand bed penyaring dipadati oleh endapan flok lumpur mikro yang menghambat aliran air.",
          remedy: "Segera picu siklus pencucian balik (Backwash) menggunakan tombol pencucian."
        });
      }
    }

    // 4. Heavy metals (Wastewater only)
    if (!isDesal && sensorData.heavyMetals.lead > 0.05) {
      activeIssues.push({
        id: "lead-critical",
        parameter: "Kadar Timbal (Pb) Kritis",
        value: `${sensorData.heavyMetals.lead.toFixed(3)} ppm`,
        limit: "< 0.05 ppm",
        severity: "alert",
        desc: "Kandungan logam berat Timbal melanggar baku mutu limbah industri. Flokulasi tidak mengikat timbal.",
        remedy: "Naikkan Dosis Koagulan PAC secara manual atau otomatis hingga kisaran 35 - 50 mg/L."
      });
    }

    // 5. Product Quality (Permeate TDS for Desal, Turbidity for Wastewater)
    if (isDesal) {
      if (tdsPermeate > 350.0 && !membraneTearSimulated) {
        activeIssues.push({
          id: "tds-high-desal",
          parameter: "Salinitas Permeate Tinggi",
          value: `${tdsPermeate} ppm`,
          limit: "< 350 ppm",
          severity: "alert",
          desc: "Kadar garam dalam produk desalinasi melebihi standar kelayakan. Penurunan efisiensi membran.",
          remedy: "Lakukan pembilasan kimia CIP atau ganti membran jika membran jenuh."
        });
      }
    } else {
      if (sensorData.stage3Turbidity > 5.0 && !membraneTearSimulated) {
        activeIssues.push({
          id: "turbidity-high",
          parameter: "Kekeruhan Filtrasi Tinggi",
          value: `${sensorData.stage3Turbidity.toFixed(1)} NTU`,
          limit: "< 5.0 NTU",
          severity: "alert",
          desc: "Air akhir keruh karena mikro flok koloid tersuspensi lolos dari sand filter.",
          remedy: "Tingkatkan Dosis Koagulan PAC ke kisaran 32 - 45 mg/L untuk mengikat koloid sempurna."
        });
      }
    }

    // 6. Dissolved Oxygen (DO)
    if (sensorData.dissolvedOxygen < 3.0) {
      activeIssues.push({
        id: "do-low",
        parameter: "Oksigen Terlarut (DO) Rendah",
        value: `${sensorData.dissolvedOxygen.toFixed(1)} mg/L`,
        limit: "> 3.0 mg/L",
        severity: "warn",
        desc: "Kandungan oksigen terlarut dalam air anjlok, berisiko melanggar standar air bersih lingkungan.",
        remedy: "Reset laju aerasi dengan mengaktifkan penguat aerator dasar."
      });
    }
  }

  // Auto solve active issues to programmatically resolve problems and stop the beep/siren
  const autoSolveActiveAlarms = () => {
    let resolvedCount = 0;
    
    // 0. Resolve Membrane Tear
    if (membraneTearSimulated) {
      setMembraneTearSimulated(false);
      resolvedCount++;
    }

    // 1. Resolve pH low
    if (sensorData.ph < 6.5) {
      setPhAdjusterFlow(26);
      resolvedCount++;
    }
    // 2. Resolve pH high
    else if (sensorData.ph > 8.5) {
      setPhAdjusterFlow(6);
      resolvedCount++;
    }

    // 3. Resolve High Pressure / Biofouling
    if (isDesal) {
      if (sensorData.filterPressure > 78.0) {
        triggerCIP(); // Programmatically starts Clean-In-Place chemical wash!
        resolvedCount++;
      }
    } else {
      if (sensorData.filterPressure > 22.0) {
        if (!isBackwashing && backwashPhase === "IDLE") {
          triggerBackwash("AI"); // Programmatically starts backwash cycle!
          resolvedCount++;
        }
      }
    }

    // 4. Resolve Heavy Metals / Salinitas / Turbidity
    if (isDesal) {
      if (tdsPermeate > 350.0) {
        // Boost antiscalant chemical dose to prevent scaling and improve rejection
        setChemicalDose(7.5);
        resolvedCount++;
      }
    } else {
      if (sensorData.heavyMetals.lead > 0.05 || sensorData.stage3Turbidity > 5.0) {
        const targetDose = Math.round((rawTurbidityBase * 0.14) + (heavyMetalsInfluent * 8) + 5);
        setChemicalDose(Math.min(100, Math.max(38, targetDose)));
        resolvedCount++;
      }
    }

    // 5. Resolve DO low
    if (sensorData.dissolvedOxygen < 3.0) {
      setRawDOBase(7.5);
      resolvedCount++;
    }

    if (resolvedCount > 0) {
      addLog(`[Pusat Resolusi AI] Memproses penyesuaian setpoint otomatis guna meredakan penyimpangan & alarm aktif.`, "success");
      speakAlert("Penyelarasan parameter kecerdasan buatan berhasil diterapkan. Mengkalibrasi ulang pompa kimia, pH stabilizer, katup air, dan memicu pembersihan filter agar alarm berhenti berbunyi.", "auto_solve_action");
      
      // Force diagnostics run
      setTimeout(() => {
        triggerAIDiagnostics(true);
      }, 1000);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen p-2 xl:p-4 text-slate-100 gap-4 overflow-hidden bg-[#070b12] font-sans">
      
      {/* FULL-WIDTH TOP BAR: DUAL OPERATING MODE & APP DESCRIPTION */}
      <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-950/50 flex items-center justify-center border border-blue-500/20 text-blue-400 shrink-0">
              <Cpu className="w-5 h-5 text-blue-400 animate-spin" style={{ animationDuration: "12s" }} />
            </div>
            <p className="text-[10px] sm:text-xs text-slate-300 font-bold uppercase tracking-wide leading-relaxed">
              Sistem IoT Otomasi & Kecerdasan Buatan Multi-Fase Industrial Desalination & Heavy Wastewater Treatment
            </p>
          </div>
          <span className="px-3 py-1 text-[10px] bg-blue-950/60 text-blue-300 font-extrabold uppercase rounded border border-blue-500/30 tracking-wider shrink-0">
            DUAL-ENGINE
          </span>
        </div>

        {/* DUAL OPERATING MODE TOGGLE GROUP */}
        <div>
          <label className="text-[9px] text-slate-500 uppercase tracking-widest font-black block mb-2">MODE OPERASI UTAMA INDUSTRIAL</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                if (operatingMode === "WASTEWATER") return;
                setOperatingMode("WASTEWATER");
                setSensorData(prev => ({ ...prev, filterPressure: 8.5, operatingMode: "WASTEWATER" }));
                addLog("Sistem berhasil dialihkan ke Mode: Pengolahan Air Limbah Industri Berat (Coagulator + Sand Filtration)", "info");
                speakAlert("Sistem dialihkan ke mode pengolahan air limbah industri berat.", "mode_wastewater");
              }}
              className={`py-3 px-4 text-xs font-black uppercase rounded-xl border transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${operatingMode === "WASTEWATER" ? "bg-gradient-to-b from-blue-950/40 to-blue-950/10 text-blue-400 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.15)]" : "bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"}`}
            >
              <Filter className={`w-5 h-5 ${operatingMode === "WASTEWATER" ? "text-blue-400" : "text-slate-500"}`} />
              LIMBAH BERAT
            </button>
            <button
              type="button"
              onClick={() => {
                if (operatingMode === "DESALINATION") return;
                setOperatingMode("DESALINATION");
                setSensorData(prev => ({ ...prev, filterPressure: 62.0, operatingMode: "DESALINATION" }));
                addLog("Sistem berhasil dialihkan ke Mode: Desalinasi Air Laut Reverse Osmosis Tekanan Tinggi (RO Booster)", "info");
                speakAlert("Sistem dialihkan ke mode desalinasi air laut reverse osmosis tekanan tinggi.", "mode_desal");
              }}
              className={`py-3 px-4 text-xs font-black uppercase rounded-xl border transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${operatingMode === "DESALINATION" ? "bg-gradient-to-b from-emerald-950/40 to-emerald-950/10 text-emerald-400 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]" : "bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"}`}
            >
              <Waves className={`w-5 h-5 ${operatingMode === "DESALINATION" ? "text-emerald-400" : "text-slate-500"}`} />
              DESALINASI RO
            </button>
          </div>
        </div>
      </div>

      {/* SPLIT SECTION BELOW TOP BAR */}
      <div className="flex-1 flex flex-col xl:flex-row gap-4 min-h-0 overflow-hidden">

        {/* ----------------- LEFT SIDEBAR: CONTROLS & TELEMETRY sliders ----------------- */}
        <div className="w-full xl:w-96 flex flex-col gap-3 shrink-0 h-[38vh] xl:h-full overflow-y-auto pr-1">

        {/* Live Simulation Controls Toggle */}
        <div className="bg-[#0c1626] border border-slate-800 rounded-xl p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-emerald-400" /> Sumber Aliran Masuk
            </h3>
            <button
              onClick={() => setIsSimulating(!isSimulating)}
              className={`px-3 py-1 text-[10px] font-bold uppercase rounded flex items-center gap-1 transition-all ${isSimulating ? 'bg-emerald-600/30 text-emerald-400 border border-emerald-500/40' : 'bg-rose-950 text-rose-400 border border-rose-500/30'}`}
            >
              {isSimulating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {isSimulating ? "Simulasi Aktif" : "Simulasi Jeda"}
            </button>
          </div>

          <div className="space-y-3.5 text-xs">
            {/* Raw Turbidity Slider */}
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                <span>Kekeruhan Awal (Turbidity):</span>
                <span className="font-mono text-amber-300">{rawTurbidityBase} NTU</span>
              </div>
              <input
                type="range"
                min="50"
                max="500"
                value={rawTurbidityBase}
                onChange={(e) => setRawTurbidityBase(parseInt(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
              />
            </div>

            {/* Heavy Metals Pollution multiplier */}
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                <span>Intensitas Polutan Logam Berat (Pb, Hg, Cd):</span>
                <span className="font-mono text-rose-400">{heavyMetalsInfluent.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.1"
                value={heavyMetalsInfluent}
                onChange={(e) => setHeavyMetalsInfluent(parseFloat(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
              />
            </div>

            {/* Inflow Rate */}
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                <span>Laju Alir Air Limbah (Inflow):</span>
                <span className="font-mono text-sky-400">{inflowRate} m³/h</span>
              </div>
              <input
                type="range"
                min="20"
                max="300"
                value={inflowRate}
                onChange={(e) => setInflowRate(parseInt(e.target.value))}
                className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
              />
            </div>

            {/* Raw Temperature Slider */}
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                <span>Suhu Limbah Masuk:</span>
                <span className="font-mono text-emerald-400">{rawTemperature} °C</span>
              </div>
              <input
                type="range"
                min="15"
                max="50"
                value={rawTemperature}
                onChange={(e) => setRawTemperature(parseInt(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
              />
            </div>

            {/* Raw DO Slider */}
            <div>
              <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                <span>Kadar Oksigen Dasar (DO):</span>
                <span className="font-mono text-cyan-400">{rawDOBase} mg/L</span>
              </div>
              <input
                type="range"
                min="2.0"
                max="12.0"
                step="0.5"
                value={rawDOBase}
                onChange={(e) => setRawDOBase(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Sistem Peringatan Suara & Alarm AI */}
        <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-3">
            <Radio className="w-4 h-4 text-rose-500 animate-pulse" /> Audio & Alarm Suara AI
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">Asisten Suara AI (Indonesian TTS):</span>
              <button
                onClick={() => setIsVoiceAlertEnabled(!isVoiceAlertEnabled)}
                className={`px-2 py-1 rounded text-[10px] font-bold border transition-all ${isVoiceAlertEnabled ? 'bg-blue-600/20 text-blue-400 border-blue-500/40' : 'bg-slate-950 border-slate-800 text-slate-600'}`}
              >
                {isVoiceAlertEnabled ? <Volume2 className="w-3.5 h-3.5 inline-block mr-1" /> : <VolumeX className="w-3.5 h-3.5 inline-block mr-1" />}
                {isVoiceAlertEnabled ? "Aktif" : "Mute"}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">Sirine Beep Alarm:</span>
              <button
                onClick={() => setIsSirenEnabled(!isSirenEnabled)}
                className={`px-2 py-1 rounded text-[10px] font-bold border transition-all ${isSirenEnabled ? 'bg-rose-500/20 text-rose-400 border-rose-500/40' : 'bg-slate-950 border-slate-800 text-slate-600'}`}
              >
                {isSirenEnabled ? <Activity className="w-3.5 h-3.5 inline-block mr-1" /> : <VolumeX className="w-3.5 h-3.5 inline-block mr-1" />}
                {isSirenEnabled ? "Bunyi" : "Mute"}
              </button>
            </div>

            <button
              type="button"
              onClick={testAIVoice}
              className="w-full py-2 bg-slate-900 hover:bg-slate-850 text-[10px] font-extrabold uppercase rounded border border-slate-800 text-slate-300 hover:text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-blue-400" /> Uji Sistem Suara Operator
            </button>
          </div>
        </div>

        {/* Dynamic Actuator Adjustment Knobs */}
        <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-orange-400" /> Aktuator Manual & Dosis
              </h3>
              {aiControlMode && (
                <span className="text-[9px] bg-emerald-950 text-emerald-400 font-extrabold px-1.5 py-0.5 rounded border border-emerald-500/30 animate-pulse">
                  AI LOCK
                </span>
              )}
            </div>

            <div className="space-y-4 text-xs">
              {/* Coagulant / Antiscalant Dose */}
              <div>
                <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                  <span>{isDesal ? "Dosis Antiscalant RO:" : "Dosis Koagulan PAC:"}</span>
                  <span className="font-mono text-orange-300">{chemicalDose} mg/L</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={isDesal ? "15" : "100"}
                  step={isDesal ? "0.1" : "1"}
                  value={chemicalDose}
                  disabled={aiControlMode}
                  onChange={(e) => setChemicalDose(parseFloat(e.target.value))}
                  className={`w-full accent-orange-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg ${aiControlMode ? 'opacity-40 cursor-not-allowed' : ''}`}
                />
              </div>

              {/* Chemical Type selection */}
              <div className="grid grid-cols-3 gap-1.5">
                {(isDesal ? ["Polycarboxylate", "Phosphonate", "Silica Inhibit"] : ["PAC", "Alum", "Ferric Sulfate"]).map((type) => (
                  <button
                    key={type}
                    onClick={() => !aiControlMode && setCoagulantType(type)}
                    disabled={aiControlMode}
                    className={`py-1 text-[8px] font-black uppercase rounded border transition-all truncate px-1 ${coagulantType === type ? 'bg-orange-600 text-slate-950 border-orange-500' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'} ${aiControlMode ? 'opacity-40' : ''}`}
                  >
                    {type}
                  </button>
                ))}
              </div>

              {/* pH Neutralizer flow */}
              <div>
                <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1">
                  <span>Injeksi Penetral pH (Alkali):</span>
                  <span className="font-mono text-purple-300">{phAdjusterFlow} mL/min</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={phAdjusterFlow}
                  disabled={aiControlMode}
                  onChange={(e) => setPhAdjusterFlow(parseInt(e.target.value))}
                  className={`w-full accent-purple-500 cursor-pointer h-1.5 bg-slate-950 rounded-lg ${aiControlMode ? 'opacity-40 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>
          </div>

          {/* DUAL MODE CONTROL CENTER (CIP vs BACKWASH) */}
          <div className="mt-3 pt-3 border-t border-slate-800/60 space-y-3">
            {isDesal ? (
              // ---------------- DESALINATION MODE: CIP & FLUSH CONTROLS ----------------
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-300 font-bold block">Pembersihan Kimia CIP</span>
                    <span className="text-[9px] text-slate-500">Mencuci membran dengan asam & alkali</span>
                  </div>
                  {cipState !== "IDLE" && (
                    <span className="text-[9px] bg-blue-950 text-blue-400 font-black px-1.5 py-0.5 rounded border border-blue-500/30 animate-pulse">
                      CIP AKTIF
                    </span>
                  )}
                </div>

                {/* CIP Stage visualizer */}
                {cipState !== "IDLE" && (
                  <div className="bg-slate-950 p-2 rounded border border-slate-900 text-[10px] space-y-1.5">
                    <div className="flex justify-between text-slate-400">
                      <span>Siklus: <strong className="text-blue-400 uppercase">{cipState}</strong></span>
                      <span>{cipProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-gradient-to-r from-blue-500 to-emerald-400 h-1.5 rounded-full transition-all duration-300" style={{ width: `${cipProgress}%` }} />
                    </div>
                  </div>
                )}

                {/* Flush Valve & Tariff Scheduling Widget */}
                <div className="grid grid-cols-2 gap-2 text-[9px] bg-slate-950/40 p-2 rounded border border-slate-900/60">
                  <div>
                    <span className="text-slate-500 block font-black uppercase text-[8px]">Katup Flush</span>
                    <span className={`font-black flex items-center gap-1 mt-0.5 ${isFlushValveOpen ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isFlushValveOpen ? 'bg-emerald-500 animate-ping' : 'bg-slate-600'}`} />
                      {isFlushValveOpen ? `Buka (${flushTimeRemaining}s)` : "Tertutup"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-black uppercase text-[8px]">Penjadwal Tarif</span>
                    <button
                      onClick={() => setScheduleEnabled(!scheduleEnabled)}
                      className={`font-black text-[9px] flex items-center gap-1 mt-0.5 uppercase cursor-pointer ${scheduleEnabled ? 'text-emerald-400' : 'text-slate-500'}`}
                    >
                      <Clock className="w-3 h-3" />
                      {scheduleEnabled ? `AKTIF (${systemHour.toString().padStart(2, "0")}:00)` : "OFF"}
                    </button>
                  </div>
                </div>

                {/* CIP Action Button */}
                <button
                  type="button"
                  onClick={triggerCIP}
                  disabled={cipState !== "IDLE" || isPumpOn}
                  className={`w-full py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${cipState !== "IDLE" ? 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed' : isPumpOn ? 'bg-[#951111]/10 hover:bg-[#951111]/20 text-[#ff4d4d] border-[#ff0000]/20' : 'bg-emerald-950/30 hover:bg-emerald-950/60 text-emerald-400 border-emerald-500/30'}`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cipState !== "IDLE" ? 'animate-spin' : ''}`} />
                  {cipState !== "IDLE" ? `Membasuh... ${cipProgress}%` : isPumpOn ? "Matikan Pompa Dulu" : "Mulai Pembersihan CIP"}
                </button>
              </div>
            ) : (
              // ---------------- WASTEWATER MODE: BACKWASH CONTROLS ----------------
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-300 font-bold block">Sistem Backwash Otomatis</span>
                    <span className="text-[9px] text-slate-500">Mencuci sand-filter otomatis saat tekanan &gt; 22 psi</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAutoBackwashEnabled(!isAutoBackwashEnabled);
                      addLog(
                        !isAutoBackwashEnabled
                          ? "Sistem Backwash otomatis diaktifkan."
                          : "Sistem Backwash otomatis dinonaktifkan. Pengendalian dialihkan ke manual.",
                        !isAutoBackwashEnabled ? "success" : "warn"
                      );
                    }}
                    className={`px-2.5 py-1 rounded text-[10px] font-black border uppercase transition-all cursor-pointer ${isAutoBackwashEnabled ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/40' : 'bg-slate-950 border-slate-800 text-slate-500'}`}
                  >
                    {isAutoBackwashEnabled ? "AUTO ON" : "AUTO OFF"}
                  </button>
                </div>

                {/* Status Pompa & Backwash Fase */}
                <div className="grid grid-cols-2 gap-2 bg-slate-950/50 p-2.5 rounded-lg border border-slate-900 text-[10px]">
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Status Pompa Utama</span>
                    <span className={`font-black flex items-center gap-1.5 mt-0.5 ${isPumpOn ? 'text-emerald-400' : 'text-rose-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${isPumpOn ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                      {backwashPhase === "PUMP_STOPPING" ? "MEMATIKAN..." : backwashPhase === "PUMP_STARTING" ? "MENYALAKAN..." : isPumpOn ? "AKTIF (ON)" : "MATI (OFF)"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase font-bold">Siklus Pembersihan</span>
                    <span className="text-slate-300 font-black flex items-center gap-1.5 mt-0.5">
                      <span className={`w-2 h-2 rounded-full ${backwashPhase === "FLUSHING" ? 'bg-blue-500 animate-ping' : backwashPhase === "IDLE" ? 'bg-slate-600' : 'bg-orange-400'}`} />
                      {backwashPhase === "IDLE" && "NORMAL (IDLE)"}
                      {backwashPhase === "PUMP_STOPPING" && "PUMP SHUTDOWN"}
                      {backwashPhase === "FLUSHING" && `FLUSHING (${backwashProgress}%)`}
                      {backwashPhase === "PUMP_STARTING" && "PUMP STARTUP"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => triggerBackwash("Manual")}
                  disabled={isBackwashing || backwashPhase !== "IDLE"}
                  className={`w-full py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${isBackwashing || backwashPhase !== "IDLE" ? 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed' : 'bg-blue-950/30 hover:bg-blue-950/60 text-blue-400 border-blue-500/30'}`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBackwashing ? 'animate-spin' : ''}`} />
                  {backwashPhase === "PUMP_STOPPING" && "Menghentikan Pompa..."}
                  {backwashPhase === "FLUSHING" && `Proses Pencucian ${backwashProgress}%`}
                  {backwashPhase === "PUMP_STARTING" && "Menyalakan Pompa..."}
                  {backwashPhase === "IDLE" && "Mulai Backwash Manual"}
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ----------------- CENTER PANEL: DIAGRAM & SCHEMATIC VIEW ----------------- */}
      <div className="flex-1 flex flex-col h-[60vh] xl:h-full gap-4">
        
        {/* Dynamic Telemetry HUD Banner */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
          {/* Output Turbidity */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-950/50 flex items-center justify-center border border-blue-500/20 text-blue-400">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">KEKERUHAN AKHIR</span>
              <span className={`text-xl font-black font-mono ${sensorData.stage3Turbidity > 5 ? 'text-rose-400' : 'text-blue-400'}`}>
                {sensorData.stage3Turbidity} {isDesal ? "TDS" : "NTU"}
              </span>
            </div>
          </div>

          {/* Clean Discharge pH */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-950/50 flex items-center justify-center border border-purple-500/20 text-purple-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">STABILISASI PH</span>
              <span className={`text-xl font-black font-mono ${(sensorData.ph < 6.5 || sensorData.ph > 8.5) ? 'text-amber-400' : 'text-emerald-400'}`}>
                {sensorData.ph}
              </span>
            </div>
          </div>

          {/* Filter Pressure Drop */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-950/50 flex items-center justify-center border border-orange-500/20 text-orange-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">TEKANAN FILTER BED</span>
              <span className={`text-xl font-black font-mono ${sensorData.filterPressure > 22 ? 'text-rose-400' : 'text-orange-300'}`}>
                {sensorData.filterPressure} psi
              </span>
            </div>
          </div>

          {/* Heavy Metals Lead PPM */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-950/50 flex items-center justify-center border border-rose-500/20 text-rose-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">KANDUNGAN TIMBAL (PB)</span>
              <span className={`text-xl font-black font-mono ${sensorData.heavyMetals.lead > 0.05 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {sensorData.heavyMetals.lead} ppm
              </span>
            </div>
          </div>

          {/* PROCESS TEMPERATURE SENSOR [NEW] */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-950/50 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
              <Thermometer className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">SUHU PROSES</span>
              <span className="text-xl font-black font-mono text-cyan-400">
                {sensorData.temperature} °C
              </span>
            </div>
          </div>

          {/* DISSOLVED OXYGEN (DO) SENSOR [NEW] */}
          <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-3 shadow-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-950/50 flex items-center justify-center border border-cyan-500/20 text-cyan-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black block">OKSIGEN TERLARUT (DO)</span>
              <span className={`text-xl font-black font-mono ${sensorData.dissolvedOxygen < 3.0 ? 'text-rose-400' : 'text-cyan-400'}`}>
                {sensorData.dissolvedOxygen} mg/L
              </span>
            </div>
          </div>
        </div>

        {/* Industrial Schematic Diagram Container */}
        <div className="flex-1 bg-[#090f19] border border-slate-800 rounded-2xl p-4 shadow-2xl relative flex flex-col justify-between scanlines">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 mb-3">
            <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" /> {isDesal ? "Diagram Skematik Sistem Desalinasi RO Air Laut" : "Diagram Skematik Aliran Filtrasi Air Limbah Industri"}
            </h2>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
              <span>Sistem Pemantauan Aktif</span>
            </div>
          </div>

          {/* Interactive Industrial Pipe Sequence Mapping */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 my-auto">
            {isDesal ? (
              // ==================== STAGES IN DESALINATION MODE ====================
              <>
                {/* Stage 1: Chemical & Antiscalant Feed */}
                <div
                  onClick={() => setActiveStage(1)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 1 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">1</span>
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Kimia & Umpan</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Antiscalant & Penstabil pH</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-blue-300 flex justify-between">
                    <span>Dosis:</span>
                    <span>{sensorData.chemicalDose} mg/L</span>
                  </div>
                </div>

                {/* Stage 2: Pre-treatment Filtration */}
                <div
                  onClick={() => setActiveStage(2)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 2 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">2</span>
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Pra-Filtrasi</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Saringan Pre-RO Keruh</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-cyan-300 flex justify-between">
                    <span>SDI Index:</span>
                    <span>{(sensorData.stage1Turbidity * 0.12).toFixed(1)} SDI</span>
                  </div>
                </div>

                {/* Stage 3: High-Pressure Booster Pump */}
                <div
                  onClick={() => setActiveStage(3)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 3 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">3</span>
                    <span className={`w-2 h-2 rounded-full ${sensorData.filterPressure > 78 ? 'bg-rose-500 animate-ping' : 'bg-orange-400'}`} />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Booster Pump</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Pompa Booster Tekanan Tinggi</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-orange-300 flex justify-between">
                    <span>Tekanan:</span>
                    <span>{sensorData.filterPressure} bar</span>
                  </div>
                </div>

                {/* Stage 4: RO Membrane Vessel */}
                <div
                  onClick={() => setActiveStage(4)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 4 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">4</span>
                    <span className={`w-2 h-2 rounded-full ${membraneTearSimulated ? 'bg-rose-500 animate-ping' : 'bg-purple-400'}`} />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Membran RO</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Lembaran Semi-Permeabel</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-purple-300 flex justify-between">
                    <span>Kondisi RO:</span>
                    <span className={sensorData.membraneHealth < 70 ? "text-rose-400" : "text-purple-300"}>{sensorData.membraneHealth}%</span>
                  </div>
                </div>

                {/* Stage 5: Clean Permeate Product */}
                <div
                  onClick={() => setActiveStage(5)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 5 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">5</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Permeate Outlet</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Tangki Penampung Hasil</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-emerald-300 flex flex-col gap-0.5">
                    <div className="flex justify-between">
                      <span>Salinitas:</span>
                      <span>{tdsPermeate} ppm</span>
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Debit Out:</span>
                      <span>{sensorData.outflowRate} m³/h</span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              // ==================== STAGES IN WASTEWATER MODE ====================
              <>
                {/* Stage 1: Coagulation */}
                <div
                  onClick={() => setActiveStage(1)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 1 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">1</span>
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Koagulasi & pH</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Injeksi {coagulantType} & Stabilizer</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-blue-300 flex justify-between">
                    <span>Dosis:</span>
                    <span>{sensorData.chemicalDose} mg/L</span>
                  </div>
                </div>

                {/* Stage 2: Sedimentation Tank */}
                <div
                  onClick={() => setActiveStage(2)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 2 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">2</span>
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Sedimentasi</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Bak Pengendapan Sludge Lumpur</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-cyan-300 flex justify-between">
                    <span>Kekeruhan:</span>
                    <span>{sensorData.stage1Turbidity} NTU</span>
                  </div>
                </div>

                {/* Stage 3: Sand/Carbon Filtration */}
                <div
                  onClick={() => setActiveStage(3)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 3 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">3</span>
                    <span className={`w-2 h-2 rounded-full ${sensorData.filterPressure > 22 ? 'bg-rose-500 animate-ping' : 'bg-orange-400'}`} />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Deep-Bed Filter</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Multi-Media Sand & Gravel Bed</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-orange-300 flex justify-between">
                    <span>Tekanan:</span>
                    <span>{sensorData.filterPressure} psi</span>
                  </div>
                </div>

                {/* Stage 4: Activated Carbon heavy metals */}
                <div
                  onClick={() => setActiveStage(4)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 4 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">4</span>
                    <span className="w-2 h-2 rounded-full bg-purple-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Karbon Aktif</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Absorbsi Logam Pb, Hg & Cd</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-purple-300 flex justify-between">
                    <span>Timbal:</span>
                    <span>{sensorData.heavyMetals.lead} ppm</span>
                  </div>
                </div>

                {/* Stage 5: RO Output Discharge */}
                <div
                  onClick={() => setActiveStage(5)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${activeStage === 5 ? 'bg-blue-950/30 border-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-[#0b121f] border-slate-800 hover:border-slate-700'}`}
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="px-1.5 py-0.5 text-[9px] bg-slate-900 text-slate-400 font-extrabold rounded">5</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <h4 className="text-[11px] font-bold text-slate-200">Discharge Valve</h4>
                  <p className="text-[9px] text-slate-400 mt-1">Discharge Compliance Outlet</p>
                  <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] font-mono text-emerald-300 flex flex-col gap-0.5">
                    <div className="flex justify-between">
                      <span>Air Bersih:</span>
                      <span>{sensorData.stage3Turbidity} NTU</span>
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Debit Out:</span>
                      <span>{sensorData.outflowRate} m³/h</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Active Stage Engineering Specifications Panel */}
          <div className="bg-[#0b121f]/90 border border-slate-800/80 rounded-xl p-3 mt-4 text-xs">
            {isDesal ? (
              // ==================== TEXT DESCRIPTIONS FOR DESALINATION ====================
              <>
                {activeStage === 1 && (
                  <div>
                    <h5 className="font-bold text-blue-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 1: Injeksi Antiscalant & Penstabil pH
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Suntikan bahan kimia antiscalant dosis tinggi berbasis polimer untuk mencegah pengendapan kerak garam sulfat dan kalsit pada permukaan membran reverse osmosis. pH disesuaikan dengan katalis asam ringan agar membrane kation-anion bekerja optimal pada efisiensi pemisahan garam tertinggi.
                    </p>
                  </div>
                )}
                {activeStage === 2 && (
                  <div>
                    <h5 className="font-bold text-cyan-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 2: Saringan Pra-Perlakuan (Multi-Media Pre-Filtrasi)
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Media penyaring padatan tersuspensi halus untuk menangkap partikel kasar dan flok organik sebelum memasuki pompa booster tekanan tinggi. Memastikan nilai SDI (Silt Density Index) serendah mungkin untuk memperpanjang usia pakai membran utama.
                    </p>
                  </div>
                )}
                {activeStage === 3 && (
                  <div>
                    <h5 className="font-bold text-orange-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 3: Pompa Booster Bertekanan Tinggi (High Pressure Booster Pump)
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Pompa pendorong berenergi tinggi untuk menghasilkan tekanan hidrolik ekstrem (55 hingga 80 bar). Tekanan ini diperlukan untuk melampaui tekanan osmotik alami air laut (~27 bar) sehingga air murni dapat menembus pori membran semi-permeabel.
                    </p>
                  </div>
                )}
                {activeStage === 4 && (
                  <div>
                    <h5 className="font-bold text-purple-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 4: Bejana Tekan & Membran Reverse Osmosis (RO)
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Modul lembaran membran semi-permeabel spiral-wound yang memisahkan ion natrium klorida (garam). Efisiensi pemisahan normal mencapai 99.3%. Rentan mengalami kerusakan struktural (Tear) yang ditandai dengan kebocoran salinitas tinggi pada aliran produk.
                    </p>
                  </div>
                )}
                {activeStage === 5 && (
                  <div>
                    <h5 className="font-bold text-emerald-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 5: Tangki Produk Murni & Uji Salinitas (TDS Product)
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Air murni hasil desalinasi yang dialirkan menuju tangki penampungan produk. Sistem sensor secara terus menerus memantau kadar total padatan terlarut (TDS) murni di bawah 350 ppm untuk menjamin air layak minum dan memenuhi kualifikasi industri.
                    </p>
                  </div>
                )}
              </>
            ) : (
              // ==================== TEXT DESCRIPTIONS FOR WASTEWATER ====================
              <>
                {activeStage === 1 && (
                  <div>
                    <h5 className="font-bold text-blue-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 1: Koagulasi, Flokulasi, & Stabilisasi pH
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Tahap pengadukan cepat di mana muatan koloid limbah dihilangkan kestabilannya dengan menyuntikkan zat koagulan seperti PAC (Polyaluminum Chloride). pH diatur ke titik optimal (sekitar 7.0-7.8) menggunakan penetral berbasis alkali untuk memicu reaksi presipitasi hidroksida logam berat.
                    </p>
                  </div>
                )}
                {activeStage === 2 && (
                  <div>
                    <h5 className="font-bold text-cyan-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 2: Bak Sedimentasi Lambat
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Limbah yang flok-nya telah terbentuk dialirkan ke bak sedimentasi dengan kecepatan laminar rendah. Partikel mikro mengendap membentuk lumpur (sludge) di dasar bak. Mengurangi kekeruhan (turbidity) awal dari ratusan NTU menjadi di bawah 50 NTU sebelum dipompa menuju filter mekanis.
                    </p>
                  </div>
                )}
                {activeStage === 3 && (
                  <div>
                    <h5 className="font-bold text-orange-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 3: Penyaringan Pasir Multi-Media (Deep-Bed Filtration)
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Penyaringan dengan pasir silika bergradasi, antrasit, dan batu garnet. Menyaring sisa flok mikro dan koloid tersuspensi (TSS). Saat filter tersumbat, resistensi meningkat yang terbaca dari nilai Pressure Drop. Tekanan di atas 22 psi memerlukan siklus pencucian balik (Backwash) segera.
                    </p>
                  </div>
                )}
                {activeStage === 4 && (
                  <div>
                    <h5 className="font-bold text-purple-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 4: Filter Adsorpsi Karbon Aktif & Penukar Ion
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Menghilangkan polutan logam berat yang larut (Timbal Pb, Raksa Hg, Kadmium Cd) melalui gaya tarik van der waals pada pori karbon mikro serta resin kation-anion. Kinerja adsorpsi logam ini dipengaruhi oleh kestabilan pH dan konsentrasi kimia koagulan pada tahap awal.
                    </p>
                  </div>
                )}
                {activeStage === 5 && (
                  <div>
                    <h5 className="font-bold text-emerald-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                      <Info className="w-4 h-4" /> Tahap 5: Katup Pembuangan & Uji Kepatuhan Lingkungan
                    </h5>
                    <p className="text-slate-400 leading-relaxed text-[10px]">
                      Uji kepatuhan mutu air sebelum dibuang ke perairan umum atau dialirkan kembali ke sistem utilitas industri. Memastikan Turbidity &lt; 5 NTU, pH antara 6.5 - 8.5, serta kandungan logam berat di bawah ambang batas bahaya (Pb &lt; 0.05, Hg &lt; 0.002, Cd &lt; 0.01 ppm).
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Real-time Telemetry & Backwash Graphs */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          
          {/* Column 1 & 2: Telemetry Graphing plots */}
          <div className="lg:col-span-2 h-44 bg-[#0b121f] border border-slate-800 rounded-2xl p-3 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-1">
              <span className="uppercase tracking-wider">{isDesal ? "Grafik Telemetri Salinitas TDS (ppm) & pH Output" : "Grafik Telemetri Kekeruhan (NTU) & pH Output"}</span>
              <span className="text-[10px] text-slate-500 font-mono">Live Update (1.5s)</span>
            </div>

            <div className="flex-1 w-full min-h-0 mt-1">
              {history.length === 0 ? (
                <div className="h-full w-full flex items-center justify-center text-xs text-slate-500 font-mono">
                  Menunggu akumulasi data sensor...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorTurb" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={isDesal ? "#10b981" : "#3b82f6"} stopOpacity={0.25}/>
                        <stop offset="95%" stopColor={isDesal ? "#10b981" : "#3b82f6"} stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPh" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="time" tick={{ fontSize: 8, fill: "#475569" }} stroke="#1e293b" />
                    <YAxis tick={{ fontSize: 8, fill: "#475569" }} stroke="#1e293b" />
                    <Tooltip contentStyle={{ backgroundColor: "#0b121f", borderColor: "#1e293b", fontSize: "10px" }} />
                    <Area type="monotone" dataKey={isDesal ? "tds" : "turbidity"} stroke={isDesal ? "#10b981" : "#3b82f6"} strokeWidth={2} fillOpacity={1} fill="url(#colorTurb)" name={isDesal ? "TDS Permeate (ppm)" : "Turbidity (NTU)"} />
                    <Area type="monotone" dataKey="ph" stroke="#a855f7" strokeWidth={1.5} fillOpacity={1} fill="url(#colorPh)" name="pH Level" />
                    <ReferenceLine y={8.5} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'pH Max', fill: '#ef4444', fontSize: 8 }} />
                    <ReferenceLine y={6.5} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'pH Min', fill: '#ef4444', fontSize: 8 }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Column 3: Backwash / CIP History Graph */}
          <div className="h-44 bg-[#0b121f] border border-slate-800 rounded-2xl p-3 shadow-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-1">
              <span className="uppercase tracking-wider flex items-center gap-1">
                <History className="w-3.5 h-3.5 text-blue-400" /> {isDesal ? "Riwayat & Hasil Pembilasan CIP" : "Riwayat & Tren Backwash"}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">{isDesal ? "Log Suhu (°C)" : "Log Peak (psi)"}</span>
            </div>

            <div className="flex-1 w-full min-h-0 mt-1">
              {backwashHistory.length === 0 ? (
                <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-500 font-mono text-center">
                  {isDesal ? "Belum ada rekaman pencucian CIP..." : "Belum ada rekaman pencucian filter..."}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={backwashHistory} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <XAxis dataKey="time" tick={{ fontSize: 8, fill: "#475569" }} stroke="#1e293b" />
                    <YAxis tick={{ fontSize: 8, fill: "#475569" }} stroke="#1e293b" domain={[0, isDesal ? 100 : 30]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0b121f", borderColor: "#1e293b", fontSize: "10px" }}
                      formatter={(value: any, name: any, props: any) => [
                        isDesal ? `${value}°C (Siklus ${props.payload.triggerType})` : `${value} psi (${props.payload.triggerType})`,
                        isDesal ? "Suhu Cairan Wash" : "Tekanan Puncak"
                      ]}
                    />
                    <Bar dataKey={isDesal ? "temperatureBefore" : "pressureBefore"} radius={[3, 3, 0, 0]}>
                      {backwashHistory.map((entry, index) => {
                        let barColor = isDesal ? "#3b82f6" : "#3b82f6"; // Default Blue
                        if (entry.triggerType === "Otomatis" || entry.triggerType === "Kimia") barColor = "#10b981"; // Emerald
                        if (entry.triggerType === "AI") barColor = "#a855f7"; // Purple
                        return <Cell key={`cell-${index}`} fill={barColor} fillOpacity={0.85} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* ----------------- RIGHT PANEL: AI BRAIN, AUTOPILOT CONTROL & CHAT ----------------- */}
      <div className="w-full xl:w-[420px] flex flex-col gap-3 shrink-0 h-[45vh] xl:h-full overflow-y-auto pl-1">
        
        {/* Toggle AI Controller Overrides */}
        <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-950/40 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Cpu className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">Sistem Kontrol AI Otomatis</h3>
                <p className="text-[10px] text-slate-500">Kecerdasan Buatan meregulasi aktuator secara dinamis</p>
              </div>
            </div>
            
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={aiControlMode}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAiControlMode(checked);
                  addLog(checked ? "Sistem kontrol AI otomatis diaktifkan. Sliders manual dikunci." : "Kontrol AI dinonaktifkan. Pengendalian kembali ke operator manual.", checked ? "success" : "warn");
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-950 rounded-full peer peer-focus:ring-2 peer-focus:ring-blue-500 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-slate-400 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 peer-checked:after:bg-white"></div>
            </label>
          </div>

          {/* Quick AI Diagnostics Trigger */}
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => triggerAIDiagnostics(true)}
              disabled={isAnalyzing}
              className={`flex-1 py-2 rounded-lg text-[10px] font-extrabold uppercase tracking-widest transition-all border flex items-center justify-center gap-1.5 ${isAnalyzing ? 'bg-slate-950 border-slate-800 text-slate-500' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white border-transparent shadow-lg shadow-blue-900/30'}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              {isAnalyzing ? "Menganalisis..." : "Audit Telemetri AI Sekarang"}
            </button>
          </div>
        </div>

        {/* PUSAT PENANGGULANGAN MASALAH & RESOLUSI ALARM AI (Indonesian) */}
        <div className={`border rounded-xl p-4 shadow-xl transition-all duration-300 ${activeIssues.length > 0 ? "bg-rose-950/20 border-rose-500/40 animate-pulse" : "bg-[#0b121f] border-slate-800"}`}>
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
              <Wrench className={`w-4 h-4 ${activeIssues.length > 0 ? "text-rose-400 animate-spin" : "text-blue-400"}`} style={activeIssues.length > 0 ? { animationDuration: "4s" } : {}} />
              Pusat Panduan & Resolusi Masalah AI
            </h3>
            {activeIssues.length > 0 ? (
              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wide bg-rose-500/20 text-rose-400 border border-rose-500/30">
                {activeIssues.length} Alarm Aktif
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wide bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                Sistem Aman
              </span>
            )}
          </div>

          <div className="space-y-3">
            {activeIssues.length > 0 ? (
              <>
                <p className="text-[10px] text-slate-300 leading-relaxed font-medium">
                  Derau suara sirine aktif karena parameter menyimpang. Ikuti instruksi taktis dari AI untuk memulihkan ekuilibrium sistem:
                </p>

                <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                  {activeIssues.map((issue) => (
                    <div key={issue.id} className="bg-slate-950/70 border border-slate-800/60 rounded-lg p-2.5 text-[11px] leading-relaxed">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-rose-400 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> {issue.parameter}
                        </span>
                        <span className="text-[9px] font-mono text-slate-400">
                          Aktual: <strong className="text-amber-300">{issue.value}</strong> (Batas: {issue.limit})
                        </span>
                      </div>
                      <p className="text-slate-400 text-[10px] mb-1">{issue.desc}</p>
                      <div className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/30 rounded border border-emerald-500/20 px-2 py-1 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span><strong>Petunjuk AI:</strong> {issue.remedy}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={autoSolveActiveAlarms}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black uppercase text-[10px] rounded-lg tracking-wider transition-all shadow-[0_0_15px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 cursor-pointer animate-pulse"
                >
                  <Sparkles className="w-4 h-4 text-slate-950 fill-slate-950 animate-bounce" />
                  Selesaikan Masalah Otomatis (Matikan Alarm)
                </button>
              </>
            ) : (
              <div className="text-center py-2.5 space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold text-slate-200">Seluruh Parameter Sesuai Kepatuhan</h4>
                  <p className="text-[10px] text-slate-400 leading-normal max-w-[280px] mx-auto mt-0.5">
                    Sistem beroperasi optimal. Audio asisten suara AI dan sirine pengaman dalam keadaan siaga tanpa keluhan penyimpangan.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* AI Diagnostics Report & Recommendations */}
        <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl flex-1 flex flex-col min-h-[160px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" /> Diagnosis & Optimasi AI
            </h3>
            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${getStatusColor(aiReport?.systemStatus || "OPTIMAL")}`}>
              {aiReport?.systemStatus || "OPTIMAL"}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
            {aiReport ? (
              <>
                {/* Efficiency rate and summary */}
                <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-slate-300 font-extrabold text-[11px] uppercase tracking-wide">
                      {aiReport.assessmentTitle}
                    </span>
                    <span className="text-emerald-400 font-mono font-bold text-[11px]">
                      {aiReport.efficiencyRating.toFixed(1)}% Efisiensi
                    </span>
                  </div>
                  <p className="text-slate-400 text-[10px] leading-relaxed">
                    {aiReport.analysisSummary}
                  </p>
                </div>

                {/* Optimasi Setpoints */}
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-black text-slate-400 block tracking-wider">
                    Saran Setpoint Aktuator (Direkomendasikan AI):
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                    <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800 flex justify-between text-slate-300">
                      <span>Dosis Koagulan:</span>
                      <span className="text-orange-300">{aiReport.recommendedSetpoints.chemicalDose} mg/L</span>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800 flex justify-between text-slate-300">
                      <span>Injeksi Alkali:</span>
                      <span className="text-purple-300">{aiReport.recommendedSetpoints.phAdjusterRate} mL/m</span>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800 flex justify-between text-slate-300">
                      <span>Katup Buangan:</span>
                      <span className="text-sky-300">{aiReport.recommendedSetpoints.outflowValvePercent}%</span>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800 flex justify-between text-slate-300">
                      <span>Target Tekanan:</span>
                      <span className="text-blue-300">{aiReport.recommendedSetpoints.systemPressureTarget} psi</span>
                    </div>
                  </div>
                </div>

                {/* Specific Parameter Audit Logs */}
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-black text-slate-400 block tracking-wider">
                    Audit Parameter Sensor:
                  </span>
                  <div className="space-y-1">
                    {aiReport.diagnostics.map((diag, index) => (
                      <div key={index} className="flex justify-between items-center text-[10px] bg-slate-950/30 p-1.5 rounded border border-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${diag.status === 'OK' ? 'bg-emerald-500' : diag.status === 'Warn' ? 'bg-amber-400' : 'bg-rose-500'}`} />
                          <span className="font-bold text-slate-300">{diag.parameter}</span>
                        </div>
                        <span className="text-slate-400 text-[9px]">{diag.observation}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Safety warnings */}
                {aiReport.warnings && aiReport.warnings.length > 0 && (
                  <div className="bg-rose-950/20 border border-rose-500/20 p-2.5 rounded-lg space-y-1">
                    <span className="text-[9px] uppercase font-bold text-rose-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Peringatan Keamanan Kepatuhan:
                    </span>
                    <ul className="list-disc pl-3 text-[9px] text-rose-300 space-y-0.5">
                      {aiReport.warnings.map((warn, index) => (
                        <li key={index}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <div className="h-full flex items-center justify-center flex-col text-slate-500 gap-2">
                <Database className="w-8 h-8 text-slate-700 animate-pulse" />
                <span>Tekan Audit untuk menghasilkan diagnosis kecerdasan buatan</span>
              </div>
            )}
          </div>
        </div>

        {/* Live Expert Chatbot */}
        <div className="bg-[#0b121f] border border-slate-800 rounded-xl p-4 shadow-xl h-[300px] flex flex-col">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 mb-2 pb-2 border-b border-slate-800 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-blue-400" /> Asisten Ahli Teknik Kimia Limbah (AI Advisor)
          </h3>

          {/* Quick Grounded Question suggestions */}
          <div className="flex gap-1 overflow-x-auto pb-2 mb-2 shrink-0 scrollbar-thin">
            {[
              "Mengapa Timbal berbahaya?",
              "Bagaimana PAC bekerja?",
              "Optimasi filter backwash",
              "Pengaruh pH pada sedimentasi"
            ].map((q, idx) => (
              <button
                key={idx}
                onClick={() => sendQuickPrompt(q)}
                className="px-2 py-1 bg-slate-950 border border-slate-800 rounded-lg text-[9px] text-slate-400 hover:text-white hover:border-slate-600 transition-all shrink-0 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Messages Panel */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2 text-xs scrollbar-thin flex flex-col">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`max-w-[85%] rounded-lg p-2.5 text-[11px] leading-relaxed ${msg.role === "user" ? "bg-blue-600 text-white self-end rounded-br-none" : "bg-slate-950/80 border border-slate-800 text-slate-300 self-start rounded-bl-none"}`}
              >
                <p>{msg.content}</p>
                <span className="text-[8px] text-slate-500 mt-1 block text-right">
                  {msg.timestamp}
                </span>
              </div>
            ))}
            {isChatSending && (
              <div className="bg-slate-950/50 text-slate-400 self-start p-2 rounded-lg text-[10px] animate-pulse">
                Asisten AI sedang memikirkan respons...
              </div>
            )}
          </div>

          {/* Message Input bar */}
          <form onSubmit={handleSendMessage} className="flex gap-1.5 border-t border-slate-800 pt-2 shrink-0">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Tanyakan optimasi kimia, pH, flokulasi..."
              className="flex-1 bg-slate-950 text-slate-100 border border-slate-800 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500 transition-all placeholder-slate-600"
            />
            <button
              type="submit"
              disabled={isChatSending || !chatInput.trim()}
              className="w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

      </div>

    </div>

      {/* ----------------- ALARMS & EVENTS REAL-TIME LOGS FOOTER ----------------- */}
      <div className="absolute bottom-2 left-2 right-2 bg-slate-950/90 border border-slate-900 rounded-xl p-2 z-20 h-28 hidden xl:flex flex-col">
        <div className="flex justify-between items-center border-b border-slate-900 pb-1 mb-1 text-[10px] text-slate-400">
          <span className="uppercase font-black flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-blue-400" /> Log Kejadian Pabrik & Kepatuhan Keamanan
          </span>
          <span className="font-mono text-[9px]">{logs.length} kejadian terekam</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 font-mono text-[9px] text-slate-400 pr-1 scrollbar-thin">
          {[...logs].reverse().map((log) => (
            <div key={log.id} className="flex items-start gap-2 py-0.5 border-b border-slate-900/30">
              <span className="text-slate-500">[{log.time}]</span>
              <span className={`font-semibold ${log.type === "alert" ? "text-rose-500" : log.type === "warn" ? "text-amber-400" : log.type === "success" ? "text-emerald-400" : "text-blue-400"}`}>
                {log.type === "alert" ? "⚠️ compliance alarm" : log.type === "warn" ? "⚡ warning" : log.type === "success" ? "✓ success" : "i system"}
              </span>
              <span className="text-slate-300">{log.msg}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
