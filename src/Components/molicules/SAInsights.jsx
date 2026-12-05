import React, { useState, useEffect } from 'react';
import { Box, Typography, Paper, TextField, Button, Grid, IconButton, Collapse, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, FormControl, InputLabel, Select, MenuItem, Checkbox, FormControlLabel } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000/api';

const initialFormState = {
  swingAge: '',
  strengthSource: '',
  allowedEntries: '',
  maxSizeCap: '',
  bias: '',
  exploitPlan: '',
  alternativePlan: '',
  whatHappening: '',
  whyHappening: '',
  whatNext: '',
  tradingObjectives: '',
  whatCanIDo: '',
  winningCharacteristics: '',
  setupWorked: '',
  setupDidntWork: '',
  notes: '',
  behaviorChecks: {}
};

const BEHAVIOR_QUESTIONS = [
  {
    key: 'leaderCheck',
    label: '1. Market Leader Identification (Against-Squat Leaders)',
    question: 'Which stocks held Strong Start (Low ≥ Open × 0.99) + TI > 1.05 and defied recent squatted/weak days?',
    placeholder: 'e.g., List leaders showing relative strength vs. market squat...'
  },
  {
    key: 'freshVsExtended',
    label: '2. Fresh Strength vs. Extended Strength (4% BO Trap)',
    question: 'Are today\'s 4% BOs and Strong Starts coming from FRESH bases, or already-extended stocks?',
    placeholder: 'e.g., Mostly extended names moving; very few fresh Day-1 bases...'
  },
  {
    key: 'threeToFiveDayCycle',
    label: '3. 3–5 Day Cycle & Fresh vs. Trend Divergence',
    question: 'After 3–5 up days, are fresh BOs weakening/squatting while established TI > 1.05 trends hold up?',
    placeholder: 'e.g., Day 4 of swing — fresh BOs squatting, TI > 1.05 leaders unaffected...'
  },
  {
    key: 'followThroughCheck',
    label: '4. Right Day & Follow-Through to Breakeven',
    question: 'Did breakouts from the last 2–3 days follow through enough to move Stop Loss to Breakeven?',
    placeholder: 'e.g., Yes, past 2 days BOs at breakeven / No, prior BOs stopped out...'
  },
  {
    key: 'openingBellTpo',
    label: '5. Opening Bell / TPO Timing vs. Quick-Money Lure',
    question: 'Are opening-bell Strong Starts (9:15–9:45) holding above Open/VWAP, or are early pops trapping buyers?',
    placeholder: 'e.g., Opening bell fades happening — wait for Subtile/confirmation...'
  },
  {
    key: 'fiveDaySectorStudy',
    label: '6. 5%–8% Up (5D) Sector & Continuation Study',
    question: 'Which 1–2 sectors are clustering in the 5%–8% Up (5D) scan, and which leaders are tightening for a 2nd entry?',
    placeholder: 'e.g., Pharma & Capital Goods leading 5D scan; MANKIND holding tight...'
  },
  {
    key: 'isolationTrapCheck',
    label: '7. Scan Isolation Check (3-Second Filter)',
    question: 'When scripts pop on the scan, are their sector peers moving together or are they isolated traps?',
    placeholder: 'e.g., Sector cluster present / Isolated single-stock spikes...'
  },
  {
    key: 'sizeConvictionCheck',
    label: '8. Position Size vs. Conviction Alignment',
    question: 'Does my planned size match today\'s regime & leader quality, or am I sizing higher after small wins / FOMO?',
    placeholder: 'e.g., Pilot/Half size only today — save full size for D1-D2 fresh thrust...'
  },
  {
    key: 'macroNewsCheck',
    label: '9. Major Market News & Catalyst Check (Pre / Intraday / Post)',
    question: 'Are there any major macro/policy catalysts today or upcoming (RBI repo rate, Fed, CPI, Budget, major index news) pre-market, intraday, or post-market that can override tight-day expectations?',
    placeholder: 'e.g., RBI repo rate decision at 10:00 AM — avoid anticipating a calm tight day or oversizing before policy news...'
  },
  {
    key: 'wormSltbTwoStage',
    label: '10. 15m & 45m Intraday Gate (4% + SLTB BO/DB vs. Worm)',
    question: 'Comparing 15m/45m SLTB BO vs. SLTB DB and 4% movers against Worm (New Highs vs. New Lows & Strong Start), do we have intraday permission to pick scan stocks?',
    placeholder: 'e.g., 15m: SLTB BO > DB & Worm Highs expanding; 45m: holding Strong Start -> GO / Squatting -> NO ENTRY...'
  },
  {
    key: 'fortyFiveMinTpoGuard',
    label: '11. First 45-Min TPO Cap & Position Judgment Guard',
    question: 'Am I capping fresh scan entries to the first 45 minutes (avoiding late post-45m squat traps) and refusing to judge my existing positions by noisy aggressive scan popups?',
    placeholder: 'e.g., Past 10:00 AM — no chasing fresh BOs; holding/managing existing positions per plan...'
  },
  {
    key: 'trimmedWatchlistReady',
    label: '12. Pre-Trimmed Watchlist Funnel (Zero Buy Paralysis)',
    question: 'Have I already studied All Symbols (sectors + price action), split Bullish Working WL vs. Red List (Ants/SLTB/$), and trimmed to an actionable strike list for instant execution?',
    placeholder: 'e.g., Working WL: 6 sector leaders | Red List (Ants/SLTB/$): 5 names — ready to click Buy on BO...'
  },
  {
    key: 'tightnessStructureCheck',
    label: '13. Tightness Structure Check (Uptrend Base vs. Counter-Rally Trap)',
    question: 'Is this tightness forming at highs in an uptrend, or is it exhausted counter-rally tightness inside a pullback/downtrend (shorting setup / squat trap even on a Fresh Burst MM day)?',
    placeholder: 'e.g., Clean uptrend base near highs (valid) / Counter-rally tightness in pullback (AVOID LONG)...'
  },
];

const DEFAULT_REALIZATIONS = [
  {
    id: 'r1',
    date: '2026-12-01',
    tag: 'Sizing Trap',
    text: 'Most of my successful trades were taken on small size, and later I sized higher on weaker days and got stopped out. Size must follow regime & leader quality, not excitement after small wins.'
  },
  {
    id: 'r2',
    date: '2026-12-01',
    tag: '4% BO Blind Spot',
    text: 'Looking at consecutive 4% BO & Strong Start days alone fools me — it does not tell whether strength is coming from fresh stocks or stocks that already moved.'
  },
  {
    id: 'r3',
    date: '2026-12-02',
    tag: '3-5D Cycle',
    text: 'Market moves in 3–5 day up thrusts, then fresh BOs become weak and stop expanding while stocks already in a good trend stay unaffected. Do not get trapped buying fresh BOs on Day 3–5+.'
  },
  {
    id: 'r4',
    date: '2026-12-02',
    tag: 'BO & Opening Bell Trap',
    text: 'Trading BOs requires quick evaluation in seconds — the lure of quick money at the opening bell is the biggest trap if I have not studied what worked vs. got squatted over prior days.'
  },
  {
    id: 'r5',
    date: '2026-12-02',
    tag: '5D Leader Study',
    text: 'Missing the 5%–8% up in 5D leader study costs me secondary continuation entries and hides which sector price action is actually leading.'
  },
  {
    id: 'r6',
    date: '2026-12-04',
    tag: 'Macro / News',
    text: 'After 6 days of MB, I anticipated a tight day, but the market opened very negative on RBI repo rate announcement news and sentiment flipped negative. Always check major market news pre-market, intraday, and post-market so macro events do not blindside technical expectations.'
  },
  {
    id: 'r7',
    date: '2026-12-05',
    tag: 'Intraday / TPO',
    text: 'Entries in the first 45 minutes get the edge to hold or exit at breakeven; entering promising scans after 45 minutes gets caught in squats and hits full SL. Never evaluate live scans in isolation — pair 15m/45m SLTB BO vs. DB and 4% scans with Worm.'
  },
  {
    id: 'r8',
    date: '2026-12-05',
    tag: 'Scan Paralysis',
    text: 'Live-analyzing random scan popups causes buy paralysis and makes me misjudge my existing positions. Pre-build Bullish Working WL + Red List (Ants/SLTB/$) from All Symbols beforehand so I only execute on the BO.'
  },
  {
    id: 'r9',
    date: '2026-12-05',
    tag: 'Price Action Trap',
    text: 'FIEMIND trap: In an MM Fresh Burst mindset, I got lured into sizing big by tightness. I missed that the stock was already in a pullback, formed an exhausted counter-rally that squatted, and dropped -4.5%. Counter-rally tightness in a pullback is a shorting setup, not a long BO.'
  },
];

const REALIZATION_TAGS = ['BO Trap', 'Price Action Trap', 'Sizing Trap', '3-5D Cycle', 'Opening Bell', 'Leader Study', 'Macro / News', 'Intraday / TPO', 'Scan Paralysis', 'General'];

const SWING_AGE_OPTIONS = [
  'Day 1-2 (Fresh Thrust)',
  'Day 3-5 (Extended Warning)',
  'Pullback / Squat',
  'Bear / Chop',
];

const STRENGTH_SOURCE_OPTIONS = [
  'Fresh BOs Expanding',
  'Established Trends Only (TI > 1.05)',
  'Isolated / Trap',
  'Broad Selling',
];

const ALLOWED_ENTRIES_OPTIONS = [
  'Fresh BOs + Opening Bell',
  'TI > 1.05 Continuation Only',
  'Half Size / Tight Stops',
  'No New Trades',
];

const MAX_SIZE_OPTIONS = [
  'Full Size',
  'Half Size',
  'Pilot Only',
  'Cash',
];

const TAPE_RULES = [
  {
    title: '1. The 3–5 Day Thrust Cycle',
    text: 'After 3–5 consecutive up days (D3+), fresh BOs dry up or squat. Protect existing trend winners and stop pressing fresh Day-1 breakouts.',
  },
  {
    title: '2. Fresh vs. Established Divergence',
    text: 'When Up ≥ 4% & Strong Close % cool down while Up 25% (Qtr/M) & TI > 1.05 leaders hold steady, the market is rotating into existing trends — do not chase new untested bases.',
  },
  {
    title: '3. Against-the-Squat Leaders',
    text: 'True leaders hold Strong Start (Low ≥ Open × 0.99) and finish strong on days when most breakouts squat.',
  },
  {
    title: '4. 5%–8% Up (5D) Continuation',
    text: 'Study the 5D momentum scan for sector clustering and tight continuation entries instead of isolated scan spikes.',
  },
  {
    title: '5. Size Follows Regime, Not Excitement',
    text: 'Deploy full size only on D1–D2 fresh thrusts with sector support — never after small early wins during Day 3–5 extended chop.',
  },
  {
    title: '6. Major Market News & Catalyst Awareness (Pre / Intraday / Post)',
    text: 'Never read MB or expect a tight consolidation day in isolation. Always check RBI repo rate, Fed/CPI, Budget, and major policy/index news pre-market, during market hours, and post-market — macro shocks override technical expectations.',
  },
  {
    title: '7. First 45-Min TPO Window & 15m/45m Worm + SLTB Gate',
    text: 'Compare 15m & 45m SLTB BO vs. SLTB DB and 4% scans with Worm (New Highs vs. Lows). Cap fresh scan entries to the first 45 minutes where traders still have the breakeven edge; late entries after 45m get squatted into SL.',
  },
  {
    title: '8. Pre-Trimmed Strike List (No Live Paralysis or Position Doubt)',
    text: 'Build Bullish Working WL and Red List (Ants/SLTB/$) from All Symbols beforehand, then trim to actionable scripts. Never judge existing positions by noisy aggressive scan popups — execute cleanly when your pre-vetted BO triggers.',
  },
  {
    title: '9. Tightness ≠ Bullish (Check Counter-Rally Structure)',
    text: 'Never get lured into bigger size by tightness alone, even on an MM Fresh Burst day. Verify whether tightness is at highs in an uptrend or an exhausted counter-rally inside a pullback (which is a shorting setup / squat trap).',
  },
];

const ROUTINE_PHASES = [
  {
    phase: 'Phase 1 · Pre-Market Situational Awareness & Prep (Before 9:15 AM)',
    steps: [
      { id: 'r_news', text: 'Check Major Market News & Policy Catalysts (RBI repo rate, Fed, CPI, Budget, index news) — pre, intraday, post.' },
      { id: 'r_mm', text: 'Read MM Table: Check Thrust Day (D1–D2 Fresh vs. D3–D5+ Extended), Cycle Read, and Fresh Up ≥ 4% vs. Established Trends (Up 25% Qtr/M, TI > 1.05).' },
      { id: 'r_5d', text: 'Study 5%–8% Up (5D) Leaders & Against-Squat Scripts (Strong Start + TI > 1.05) to spot leading sectors & 2nd entries.' },
      { id: 'r_wl', text: 'Scan All Symbols → Funnel into Bullish Working WL (leaders) + Red List (Ants / SLTB / $) → Trim to Actionable Strike List.' },
      { id: 'r_size', text: 'Set Today\'s Allowed Entries & Max Size Cap in SA (Full size ONLY on D1–D2 Fresh Thrust; Pilot/Half on D3+ or uncertain days).' },
    ],
  },
  {
    phase: 'Phase 2 · First 15-Min & 45-Min Execution Window (9:15 AM – 10:00 AM)',
    steps: [
      { id: 'r_15m', text: '15-Min Rule (9:15–9:30 AM): Compare 15m SLTB BO vs. SLTB DB and 4% movers against Worm (New Highs vs. New Lows & Strong Start).' },
      { id: 'r_exec', text: 'Execute ASAP on Pre-Trimmed Strike List BOs ONLY when Sector + Strong Start + Worm/SLTB align (3-second filter — no live over-analysis).' },
      { id: 'r_45m', text: '45-Min TPO Cutoff (10:00 AM): Re-evaluate 4% + SLTB + Worm. Are early BOs continuing or squatting? Cap fresh scan chasing after 45m.' },
    ],
  },
  {
    phase: 'Phase 3 · Post-45m & Position Management (10:00 AM – 3:30 PM)',
    steps: [
      { id: 'r_late', text: 'Avoid Late Entries: Do not chase promising scans after 45m — first-45m entries have the breakeven edge; late entries hit SL.' },
      { id: 'r_hold', text: 'Manage Positions by Plan (not by noisy aggressive scan popups): Move SL to Breakeven when earned; respect existing SL.' },
    ],
  },
  {
    phase: 'Phase 4 · End-of-Day Review & Journal (After 3:30 PM)',
    steps: [
      { id: 'r_eod_mm', text: 'Check whether today\'s Strong Starts finished as Strong Closes or squatted, and update SA Cycle & Behavior Audit.' },
      { id: 'r_eod_size', text: 'Audit finished trades in Holdings Summary (Entry MM, Size Risk, Sell-Side Exit MM) and record any raw trap/realization.' },
    ],
  },
];

const EXECUTE_GO_RULES = [
  'D1–D2 Fresh Thrust on MM (or clean Trend Continuation in TI > 1.05 leaders with tight consolidation).',
  '15m & 45m SLTB BO > SLTB DB paired with expanding Worm New Highs & Strong Start.',
  'Inside the First 45-Min TPO Window (9:15–10:00 AM) on pre-trimmed Working WL / Red List (Ants/SLTB/$) scripts.',
  'Sector Cluster confirmed (2+ peers moving) + Strong Start (Low ≥ Open × 0.99) + No conflicting macro news.',
  'Prior 2–3 days\' breakouts followed through enough to move SL to Breakeven.',
];

const EXECUTE_NOGO_RULES = [
  'Past the First 45-Min Window chasing fresh live scans (late entry right into early profit-taking → SL hit).',
  'Reading 4% / SLTB / Ants scans in isolation when Worm New Lows are rising or SLTB DB > SLTB BO.',
  'Day 3–5+ Extended Thrust where fresh BOs are squatting/failing (never press fresh Day-1 BOs here).',
  'Major unpriced Macro/Policy Catalyst (RBI repo rate, Fed, CPI, Budget) creating sudden negative open or shock.',
  'Isolated single-stock scan popup with weak sector, breached Open, or FOMO after small early wins (oversizing trap).',
  'Tightness formed after an exhausted counter-rally inside a pullback/downtrend (bear flag / FIEMIND trap — even on a bullish MM Fresh Burst day).',
];

const SectionContainer = ({ title, children }) => (
  <Box sx={{ mb: 3, p: 2.5, border: '1px solid #e0e0e0', borderRadius: 2, bgcolor: '#fafafa' }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#333', mb: 2, borderBottom: '1px solid #ccc', pb: 0.5 }}>
      {title}
    </Typography>
    <Grid container spacing={2}>
      {children}
    </Grid>
  </Box>
);

const ViewSectionContainer = ({ title, children }) => (
  <Box sx={{ mb: 3 }}>
    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#333', borderBottom: '1px solid #ccc', pb: 0.5, mb: 1.5 }}>
      {title}
    </Typography>
    <Grid container spacing={3}>
      {children}
    </Grid>
  </Box>
);

const INSIGHT_FIELDS = [
  {
    group: '1. Situation', fields: [
      { key: 'whatHappening', label: 'What is happening in the market?' },
      { key: 'whyHappening', label: 'Why is it happening?' },
      { key: 'whatNext', label: 'What will happen next?' },
    ]
  },
  {
    group: '2. Risk', fields: [
      { key: 'bias', label: 'What is my market bias today?' },
      { key: 'exploitPlan', label: 'Is there a plan to exploit it?' },
      { key: 'alternativePlan', label: 'Is there an alternative plan?' },
    ]
  },
  {
    group: '3. Process', fields: [
      { key: 'tradingObjectives', label: 'What does it mean in terms of my trading objectives?' },
      { key: 'whatCanIDo', label: 'What can I do about it?' },
    ]
  },
  {
    group: '4. Setup\'s', fields: [
      { key: 'winningCharacteristics', label: 'Winning characteristics' },
      { key: 'setupWorked', label: 'Setup which worked' },
      { key: 'setupDidntWork', label: 'Setup which didn\'t work' },
      { key: 'notes', label: 'Additional Notes' },
    ]
  },
  {
    group: '5. Behavior Audit', fields: [
      { key: 'behaviorAudit', label: 'Daily Trap & Behavior Questions (13)' },
    ]
  }
];

const SAInsights = () => {
  const [insights, setInsights] = useState([]);
  const [formData, setFormData] = useState(initialFormState);
  const [isEditing, setIsEditing] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [activeField, setActiveField] = useState('behaviorAudit');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showRoutine, setShowRoutine] = useState(false);
  const [routineChecks, setRoutineChecks] = useState({});
  const [showRealizations, setShowRealizations] = useState(false);
  const [realizations, setRealizations] = useState(() => {
    try {
      const saved = localStorage.getItem('tapeRealizations');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_REALIZATIONS;
  });
  const [newRealizationText, setNewRealizationText] = useState('');
  const [newRealizationTag, setNewRealizationTag] = useState('BO Trap');

  const todayDate = new Date().toISOString().split('T')[0];
  const [currentDate, setCurrentDate] = useState(todayDate);

  useEffect(() => {
    fetchInsights();
    fetchRealizations();
  }, []);

  const fetchRealizations = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const resp = await axios.get(`${BACKEND_URL}/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const backendList = resp.data?.data?.tapeRealizations;
      if (Array.isArray(backendList) && backendList.length > 0) {
        setRealizations(backendList);
        localStorage.setItem('tapeRealizations', JSON.stringify(backendList));
      }
    } catch {
      // keep local fallback
    }
  };

  const syncRealizations = async (nextList) => {
    setRealizations(nextList);
    localStorage.setItem('tapeRealizations', JSON.stringify(nextList));
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const resp = await axios.get(`${BACKEND_URL}/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const existing = resp.data?.data || {};
      await axios.post(`${BACKEND_URL}/settings`, {
        ...existing,
        tapeRealizations: nextList
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (err) {
      console.warn('Failed to sync tape realizations:', err.message);
    }
  };

  const handleAddRealization = () => {
    const trimmed = newRealizationText.trim();
    if (!trimmed) return;
    const item = {
      id: `r_${Date.now()}`,
      date: todayDate,
      tag: newRealizationTag,
      text: trimmed,
    };
    syncRealizations([item, ...realizations]);
    setNewRealizationText('');
  };

  const handleDeleteRealization = (id) => {
    syncRealizations(realizations.filter((r) => r.id !== id));
  };

  const fetchInsights = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${BACKEND_URL}/market-breadth/sa-insights`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.status === 'success') {
        setInsights(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch SA insights:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleBehaviorAnswerChange = (qKey, value) => {
    setFormData(prev => ({
      ...prev,
      behaviorChecks: {
        ...(prev.behaviorChecks || {}),
        [qKey]: value,
      },
    }));
  };

  const handleSubmit = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${BACKEND_URL}/market-breadth/sa-insights`, {
        ...formData,
        date: currentDate
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIsEditing(false);
      setFormData(initialFormState);
      setCurrentDate(todayDate);
      fetchInsights();
    } catch (error) {
      console.error('Failed to save SA insight:', error);
    }
  };

  const handleDelete = async (date) => {
    if (!window.confirm(`Are you sure you want to delete the insight for ${date}?`)) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${BACKEND_URL}/market-breadth/sa-insights/${date}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchInsights();
    } catch (error) {
      console.error('Failed to delete SA insight:', error);
    }
  };

  const handleEdit = (insight) => {
    setFormData({
      swingAge: insight.swingAge || '',
      strengthSource: insight.strengthSource || '',
      allowedEntries: insight.allowedEntries || '',
      maxSizeCap: insight.maxSizeCap || '',
      bias: insight.bias || '',
      exploitPlan: insight.exploitPlan || '',
      alternativePlan: insight.alternativePlan || '',
      whatHappening: insight.whatHappening || '',
      whyHappening: insight.whyHappening || '',
      whatNext: insight.whatNext || '',
      tradingObjectives: insight.tradingObjectives || '',
      whatCanIDo: insight.whatCanIDo || '',
      winningCharacteristics: insight.winningCharacteristics || '',
      setupWorked: insight.setupWorked || '',
      setupDidntWork: insight.setupDidntWork || '',
      notes: insight.notes || '',
      behaviorChecks: insight.behaviorChecks || {}
    });
    setCurrentDate(insight.date);
    setIsEditing(true);
    setActiveField('behaviorAudit');
    setIsPreviewMode(false);
    // scroll to top
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const handleCreateNew = () => {
    setFormData(initialFormState);
    setCurrentDate(todayDate);
    setIsEditing(true);
    setActiveField('behaviorAudit');
    setIsPreviewMode(false);
  };

  const toggleRow = (date) => {
    setExpandedRowId(prev => prev === date ? null : date);
  };

  return (
    <Box sx={{ mt: 4 }}>
      {/* Dedicated Trading Process, Routine Template & Execution Gate */}
      <Paper sx={{ p: 3, bgcolor: '#fff', borderRadius: 2, borderLeft: '4px solid #000', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', mb: 3 }}>
        <Box
          onClick={() => setShowRoutine((prev) => !prev)}
          sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', mb: showRoutine ? 2 : 0 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a' }}>
              Daily Trading Process &amp; Execution Routine (Template)
            </Typography>
            <Chip
              label={`${Object.values(routineChecks).filter(Boolean).length} / ${ROUTINE_PHASES.reduce((a, p) => a + p.steps.length, 0)} Done`}
              size="small"
              sx={{ bgcolor: '#f1f5f9', color: '#0f172a', fontWeight: 700, fontSize: '0.7rem', height: 22 }}
            />
            {Object.values(routineChecks).some(Boolean) && (
              <Button
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  setRoutineChecks({});
                }}
                sx={{ textTransform: 'none', fontSize: '0.72rem', py: 0, minWidth: 0, color: '#64748b' }}
              >
                Reset
              </Button>
            )}
          </Box>
          <IconButton size="small">
            {showRoutine ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </Box>

        <Collapse in={showRoutine}>
          {/* When to Execute vs When NOT to Execute */}
          <Grid container spacing={2} sx={{ mb: 2.5 }}>
            <Grid item xs={12} md={6}>
              <Box sx={{ p: 2, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #cbd5e1', height: '100%' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#0f172a', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.76rem' }}>
                  ✓ When to Execute (GO Checklist)
                </Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.2, '& li': { mb: 0.65, fontSize: '0.8rem', color: '#334155', lineHeight: 1.4 } }}>
                  {EXECUTE_GO_RULES.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </Box>
              </Box>
            </Grid>
            <Grid item xs={12} md={6}>
              <Box sx={{ p: 2, borderRadius: 1.5, bgcolor: '#fafafa', border: '1px solid #e4e4e7', height: '100%' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#18181b', mb: 1, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.76rem' }}>
                  ✕ When NOT to Execute (Stand Down / Trap Filter)
                </Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.2, '& li': { mb: 0.65, fontSize: '0.8rem', color: '#52525b', lineHeight: 1.4 } }}>
                  {EXECUTE_NOGO_RULES.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </Box>
              </Box>
            </Grid>
          </Grid>

          {/* 4-Phase Daily Routine Walkthrough */}
          <Grid container spacing={2}>
            {ROUTINE_PHASES.map((group) => (
              <Grid item xs={12} md={6} key={group.phase}>
                <Box sx={{ p: 2, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0f172a', fontSize: '0.82rem', mb: 1 }}>
                    {group.phase}
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    {group.steps.map((step) => {
                      const checked = Boolean(routineChecks[step.id]);
                      return (
                        <FormControlLabel
                          key={step.id}
                          control={
                            <Checkbox
                              size="small"
                              checked={checked}
                              onChange={(e) =>
                                setRoutineChecks((prev) => ({ ...prev, [step.id]: e.target.checked }))
                              }
                              sx={{ py: 0.4, color: '#94a3b8', '&.Mui-checked': { color: '#0f172a' } }}
                            />
                          }
                          label={
                            <Typography
                              variant="body2"
                              sx={{
                                fontSize: '0.78rem',
                                lineHeight: 1.4,
                                color: checked ? '#64748b' : '#334155',
                                textDecoration: checked ? 'line-through' : 'none',
                              }}
                            >
                              {step.text}
                            </Typography>
                          }
                          sx={{ alignItems: 'flex-start', mx: 0, my: 0.2 }}
                        />
                      );
                    })}
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Collapse>
      </Paper>

      {/* Pinned Tape Rules (Read Daily) */}
      <Paper sx={{ p: 3, bgcolor: '#fff', borderRadius: 2, borderLeft: '4px solid #0f172a', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', mb: 3 }}>
        <Box
          onClick={() => setShowRules((prev) => !prev)}
          sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', mb: showRules ? 2 : 0 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a' }}>
              My Tape Rules &amp; Cycle Observations (Read Daily)
            </Typography>
            <Chip label="Morning Readout" size="small" sx={{ bgcolor: '#f1f5f9', color: '#334155', fontWeight: 600, fontSize: '0.7rem', height: 22 }} />
          </Box>
          <IconButton size="small">
            {showRules ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </Box>
        <Collapse in={showRules}>
          <Grid container spacing={1.5}>
            {TAPE_RULES.map((rule) => (
              <Grid item xs={12} md={6} key={rule.title}>
                <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0f172a', fontSize: '0.82rem', mb: 0.5 }}>
                    {rule.title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#475569', fontSize: '0.78rem', lineHeight: 1.45 }}>
                    {rule.text}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Collapse>
      </Paper>

      {/* Self-Realizations & Market Traps (Raw Notes Journal) */}
      <Paper sx={{ p: 3, bgcolor: '#fff', borderRadius: 2, borderLeft: '4px solid #333', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', mb: 3 }}>
        <Box
          onClick={() => setShowRealizations((prev) => !prev)}
          sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', mb: showRealizations ? 2 : 0 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a' }}>
              Self-Realizations &amp; How the Market Trapped Me (Raw Thoughts)
            </Typography>
            <Chip label={`${realizations.length} Notes`} size="small" sx={{ bgcolor: '#f1f5f9', color: '#334155', fontWeight: 600, fontSize: '0.7rem', height: 22 }} />
          </Box>
          <IconButton size="small">
            {showRealizations ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </Box>
        <Collapse in={showRealizations}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, mb: 2.5 }}>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Tag</InputLabel>
              <Select
                value={newRealizationTag}
                label="Tag"
                onChange={(e) => setNewRealizationTag(e.target.value)}
              >
                {REALIZATION_TAGS.map((t) => (
                  <MenuItem key={t} value={t}>{t}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              size="small"
              multiline
              maxRows={3}
              placeholder="Write down a raw realization or how the market trapped you today (to re-read daily)..."
              value={newRealizationText}
              onChange={(e) => setNewRealizationText(e.target.value)}
            />
            <Button
              variant="contained"
              onClick={handleAddRealization}
              disabled={!newRealizationText.trim()}
              sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#000' }, textTransform: 'none', px: 2.5, whiteSpace: 'nowrap', height: 40 }}
            >
              Record Thought
            </Button>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, maxHeight: 340, overflowY: 'auto', pr: 0.5 }}>
            {realizations.map((item) => (
              <Box
                key={item.id}
                sx={{
                  p: 1.75,
                  borderRadius: 1.5,
                  bgcolor: '#fafafa',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 1.5,
                }}
              >
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                    <Chip label={item.tag || 'General'} size="small" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }} />
                    {item.date && (
                      <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.72rem' }}>
                        {item.date}
                      </Typography>
                    )}
                  </Box>
                  <Typography variant="body2" sx={{ color: '#1e293b', fontSize: '0.84rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {item.text}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => handleDeleteRealization(item.id)} sx={{ color: '#94a3b8', '&:hover': { color: '#dc2626' } }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
          </Box>
        </Collapse>
      </Paper>

      <Paper sx={{ p: 3, bgcolor: '#fff', borderRadius: 2, borderLeft: '4px solid #333', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 600, color: '#333' }}>
            Situational Awareness (SA) Insights
          </Typography>
          {!isEditing && (
            <Button
              variant="contained"
              onClick={handleCreateNew}
              size="small"
              sx={{ bgcolor: '#333', color: '#fff', '&:hover': { bgcolor: '#000' } }}
            >
              New Insight
            </Button>
          )}
        </Box>

        {isEditing && (
          <Box sx={{ mb: 5, p: 3, border: '1px solid #e0e0e0', borderRadius: 2, bgcolor: '#fafafa' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <TextField
                label="Date"
                type="date"
                value={currentDate}
                onChange={(e) => setCurrentDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
                variant="outlined"
                size="small"
                sx={{ width: 200 }}
              />
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  variant={!isPreviewMode ? 'contained' : 'outlined'}
                  onClick={() => setIsPreviewMode(false)}
                  sx={{ bgcolor: !isPreviewMode ? '#333' : 'transparent', color: !isPreviewMode ? '#fff' : '#333', borderColor: '#333', '&:hover': { bgcolor: !isPreviewMode ? '#000' : 'rgba(0,0,0,0.05)' } }}
                >
                  Edit
                </Button>
                <Button
                  variant={isPreviewMode ? 'contained' : 'outlined'}
                  onClick={() => setIsPreviewMode(true)}
                  sx={{ mr: 2, bgcolor: isPreviewMode ? '#333' : 'transparent', color: isPreviewMode ? '#fff' : '#333', borderColor: '#333', '&:hover': { bgcolor: isPreviewMode ? '#000' : 'rgba(0,0,0,0.05)' } }}
                >
                  Review
                </Button>

                <Button
                  variant="outlined"
                  onClick={() => setIsEditing(false)}
                  sx={{ color: '#333', borderColor: '#333', '&:hover': { borderColor: '#000', bgcolor: 'rgba(0,0,0,0.05)' } }}
                >
                  Cancel
                </Button>
                <Button
                  variant="contained"
                  onClick={handleSubmit}
                  sx={{ bgcolor: '#333', color: '#fff', '&:hover': { bgcolor: '#000' }, px: 3 }}
                >
                  Save Insight
                </Button>
              </Box>
            </Box>

            {/* 4 Quick Morning Readout Selectors */}
            <Box sx={{ mb: 3, p: 2, bgcolor: '#fff', borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.6, display: 'block', mb: 1.5 }}>
                Morning Regime &amp; Cycle Readout (Quick Select)
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6} md={3}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Swing / Thrust Age</InputLabel>
                    <Select
                      name="swingAge"
                      value={formData.swingAge}
                      label="Swing / Thrust Age"
                      onChange={handleInputChange}
                    >
                      <MenuItem value=""><em>None</em></MenuItem>
                      {SWING_AGE_OPTIONS.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Where Strength Lives</InputLabel>
                    <Select
                      name="strengthSource"
                      value={formData.strengthSource}
                      label="Where Strength Lives"
                      onChange={handleInputChange}
                    >
                      <MenuItem value=""><em>None</em></MenuItem>
                      {STRENGTH_SOURCE_OPTIONS.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Allowed Entries</InputLabel>
                    <Select
                      name="allowedEntries"
                      value={formData.allowedEntries}
                      label="Allowed Entries"
                      onChange={handleInputChange}
                    >
                      <MenuItem value=""><em>None</em></MenuItem>
                      {ALLOWED_ENTRIES_OPTIONS.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Max Size Cap</InputLabel>
                    <Select
                      name="maxSizeCap"
                      value={formData.maxSizeCap}
                      label="Max Size Cap"
                      onChange={handleInputChange}
                    >
                      <MenuItem value=""><em>None</em></MenuItem>
                      {MAX_SIZE_OPTIONS.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Box>

            {!isPreviewMode ? (
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4 }}>
                {/* Left Sidebar: Field Selection Menu */}
                <Box sx={{ width: { xs: '100%', md: '300px' }, flexShrink: 0, borderRight: { md: '1px solid #e0e0e0' }, pr: { md: 2 } }}>
                  <Typography variant="subtitle2" sx={{ mb: 2, color: '#666' }}>Select a topic to focus on:</Typography>
                  {INSIGHT_FIELDS.map((group) => (
                    <Box key={group.group} sx={{ mb: 3 }}>
                      <Typography variant="caption" sx={{ fontWeight: 'bold', color: '#999', textTransform: 'uppercase', letterSpacing: 1 }}>{group.group}</Typography>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
                        {group.fields.map(field => {
                          const hasContent = field.key === 'behaviorAudit'
                            ? Object.values(formData.behaviorChecks || {}).some(Boolean)
                            : !!formData[field.key];
                          return (
                            <Button
                              key={field.key}
                              variant={activeField === field.key ? 'contained' : (hasContent ? 'outlined' : 'text')}
                              onClick={() => setActiveField(field.key)}
                              sx={{
                                justifyContent: 'flex-start',
                                textAlign: 'left',
                                textTransform: 'none',
                                color: activeField === field.key ? '#fff' : '#333',
                                bgcolor: activeField === field.key ? '#333' : 'transparent',
                                borderColor: hasContent && activeField !== field.key ? '#ccc' : 'transparent',
                                '&:hover': { bgcolor: activeField === field.key ? '#000' : '#eee' }
                              }}
                            >
                              {field.label} {hasContent && activeField !== field.key && ' ✓'}
                            </Button>
                          );
                        })}
                      </Box>
                    </Box>
                  ))}
                </Box>

                {/* Right Area: The Big Box */}
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  {activeField === 'behaviorAudit' ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Typography variant="h6" sx={{ color: '#0f172a', fontWeight: 700 }}>
                        Daily Behavior &amp; Trap Audit (Answer Mechanically Before Trading)
                      </Typography>
                      {BEHAVIOR_QUESTIONS.map((q) => (
                        <Box key={q.key} sx={{ p: 2, bgcolor: '#fff', borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0f172a', mb: 0.4 }}>
                            {q.label}
                          </Typography>
                          <Typography variant="body2" sx={{ color: '#475569', mb: 1.25, fontSize: '0.82rem' }}>
                            {q.question}
                          </Typography>
                          <TextField
                            fullWidth
                            size="small"
                            multiline
                            minRows={2}
                            placeholder={q.placeholder}
                            value={(formData.behaviorChecks && formData.behaviorChecks[q.key]) || ''}
                            onChange={(e) => handleBehaviorAnswerChange(q.key, e.target.value)}
                            sx={{ bgcolor: '#fafafa' }}
                          />
                        </Box>
                      ))}
                    </Box>
                  ) : (() => {
                    const activeFieldObj = INSIGHT_FIELDS.flatMap(g => g.fields).find(f => f.key === activeField);
                    if (!activeFieldObj) return null;
                    return (
                      <Box sx={{ height: '100%', width: '100%', display: 'flex', flexDirection: 'column' }}>
                        <Typography variant="h6" sx={{ mb: 2, color: '#333' }}>{activeFieldObj.label}</Typography>
                        <TextField
                          fullWidth
                          autoFocus
                          multiline
                          minRows={18}
                          variant="outlined"
                          placeholder="Type your insights here..."
                          name={activeField}
                          value={formData[activeField]}
                          onChange={handleInputChange}
                          sx={{ bgcolor: '#fff', width: '100%' }}
                        />
                      </Box>
                    );
                  })()}
                </Box>
              </Box>
            ) : (
              /* Preview Mode */
              <Box sx={{ p: 3, bgcolor: '#fff', borderRadius: 1, border: '1px solid #e0e0e0' }}>
                <Typography variant="h6" sx={{ mb: 3, borderBottom: '1px solid #eee', pb: 1 }}>Review Insights for {currentDate}</Typography>
                {INSIGHT_FIELDS.map((group) => {
                  const isBehaviorGroup = group.fields.some(f => f.key === 'behaviorAudit');
                  if (isBehaviorGroup) {
                    const checks = formData.behaviorChecks || {};
                    const hasBehavior = Object.values(checks).some(Boolean);
                    if (!hasBehavior) return null;
                    return (
                      <ViewSectionContainer key={group.group} title={group.group}>
                        {BEHAVIOR_QUESTIONS.map((q) => {
                          if (!checks[q.key]) return null;
                          return (
                            <Grid item xs={12} md={6} key={q.key}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>{q.label}</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333', bgcolor: '#f9f9f9', p: 1.5, borderRadius: 1, border: '1px solid #eee' }}>{checks[q.key]}</Typography>
                            </Grid>
                          );
                        })}
                      </ViewSectionContainer>
                    );
                  }

                  const hasAnyContent = group.fields.some(f => !!formData[f.key]);
                  if (!hasAnyContent) return null;

                  return (
                    <ViewSectionContainer key={group.group} title={group.group}>
                      {group.fields.map(field => {
                        if (!formData[field.key]) return null;
                        return (
                          <Grid item xs={12} sm={12} md={6} key={field.key}>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>{field.label}</Typography>
                            <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333', bgcolor: '#f9f9f9', p: 1.5, borderRadius: 1, border: '1px solid #eee' }}>{formData[field.key]}</Typography>
                          </Grid>
                        );
                      })}
                    </ViewSectionContainer>
                  );
                })}
              </Box>
            )}

          </Box>
        )}

        <TableContainer sx={{ mt: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#f4f4f5' }}>
                <TableCell width="50px" />
                <TableCell sx={{ fontWeight: 600, color: '#333' }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 600, color: '#333' }}>Regime / Cycle</TableCell>
                <TableCell sx={{ fontWeight: 600, color: '#333' }}>Market Bias</TableCell>
                <TableCell width="120px" align="right" sx={{ fontWeight: 600, color: '#333' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {insights.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 3, color: '#666' }}>No insights recorded yet.</TableCell>
                </TableRow>
              )}
              {insights.map((insight) => (
                <React.Fragment key={insight.date}>
                  <TableRow sx={{ '& > *': { borderBottom: 'unset' }, bgcolor: expandedRowId === insight.date ? '#fafafa' : 'inherit' }}>
                    <TableCell>
                      <IconButton size="small" onClick={() => toggleRow(insight.date)}>
                        {expandedRowId === insight.date ? <KeyboardArrowUpIcon sx={{ color: '#333' }} /> : <KeyboardArrowDownIcon sx={{ color: '#333' }} />}
                      </IconButton>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500, color: '#333', whiteSpace: 'nowrap' }}>{insight.date}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {insight.swingAge && <Chip label={insight.swingAge} size="small" sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#fffbeb', color: '#b45309', fontWeight: 600 }} />}
                        {insight.strengthSource && <Chip label={insight.strengthSource} size="small" sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#eff6ff', color: '#1d4ed8', fontWeight: 600 }} />}
                        {insight.maxSizeCap && <Chip label={insight.maxSizeCap} size="small" sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#f1f5f9', color: '#0f172a', fontWeight: 600 }} />}
                        {!insight.swingAge && !insight.strengthSource && !insight.maxSizeCap && <Typography variant="caption" color="text.secondary">-</Typography>}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ color: '#555' }}>{insight.bias ? insight.bias.substring(0, 80) + (insight.bias.length > 80 ? '...' : '') : 'N/A'}</TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => handleEdit(insight)} sx={{ color: '#666', '&:hover': { color: '#000' } }}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleDelete(insight.date)} sx={{ color: '#666', '&:hover': { color: '#d32f2f' } }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell style={{ paddingBottom: 0, paddingTop: 0 }} colSpan={5}>
                      <Collapse in={expandedRowId === insight.date} timeout="auto" unmountOnExit>
                        <Box sx={{ margin: 2, p: 3, bgcolor: '#fff', borderRadius: 1, border: '1px solid #e0e0e0' }}>
                          {(insight.swingAge || insight.strengthSource || insight.allowedEntries || insight.maxSizeCap) && (
                            <ViewSectionContainer title="0. Cycle & Regime Readout">
                              <Grid item xs={12} sm={3}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Swing / Thrust Age</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>{insight.swingAge || '-'}</Typography>
                              </Grid>
                              <Grid item xs={12} sm={3}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Where Strength Lives</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>{insight.strengthSource || '-'}</Typography>
                              </Grid>
                              <Grid item xs={12} sm={3}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Allowed Entries</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>{insight.allowedEntries || '-'}</Typography>
                              </Grid>
                              <Grid item xs={12} sm={3}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Max Size Cap</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>{insight.maxSizeCap || '-'}</Typography>
                              </Grid>
                            </ViewSectionContainer>
                          )}

                          <ViewSectionContainer title="1. Situation">
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>What is happening in the market?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.whatHappening || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Why is it happening?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.whyHappening || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>What will happen next?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.whatNext || '-'}</Typography>
                            </Grid>
                          </ViewSectionContainer>

                          <ViewSectionContainer title="2. Risk">
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>What is my market bias today?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.bias || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Is there a plan to exploit it?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.exploitPlan || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Is there an alternative plan?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.alternativePlan || '-'}</Typography>
                            </Grid>
                          </ViewSectionContainer>

                          <ViewSectionContainer title="3. Process">
                            <Grid item xs={12} sm={6}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Trading Objectives Impact</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.tradingObjectives || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>What can I do about it?</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.whatCanIDo || '-'}</Typography>
                            </Grid>
                          </ViewSectionContainer>

                          <ViewSectionContainer title="4. Setup's">
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Winning characteristics</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.winningCharacteristics || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Setup which worked</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.setupWorked || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Setup which didn't work</Typography>
                              <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{insight.setupDidntWork || '-'}</Typography>
                            </Grid>
                            {insight.notes && (
                              <Grid item xs={12}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>Notes</Typography>
                                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: '#333' }}>{insight.notes}</Typography>
                              </Grid>
                            )}
                          </ViewSectionContainer>

                          {insight.behaviorChecks && Object.values(insight.behaviorChecks).some(Boolean) && (
                            <ViewSectionContainer title="5. Daily Behavior & Trap Audit">
                              {BEHAVIOR_QUESTIONS.map((q) => {
                                const ans = insight.behaviorChecks[q.key];
                                if (!ans) return null;
                                return (
                                  <Grid item xs={12} sm={6} key={q.key}>
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#666' }}>{q.label}</Typography>
                                    <Typography variant="body2" sx={{ mb: 1.5, whiteSpace: 'pre-wrap', color: '#333' }}>{ans}</Typography>
                                  </Grid>
                                );
                              })}
                            </ViewSectionContainer>
                          )}
                        </Box>
                      </Collapse>
                    </TableCell>
                  </TableRow>
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};

export default SAInsights;
