function measure(raw){
 if(!raw||raw.length!==9||!raw.slice(1).every(Number.isFinite))return null;
 const [code,a,b,c,d,e,f,g,h]=raw;
 if(Math.min(a,c,e,g)<=0)return null;
 const growth=100*(g/c-1), spread=100*(h/g-d/c),half=f+h,old=b+d;
 const checks=[g>c,h>0&&h>d,spread>=0.5,half>0&&half>old];
 return {code,growth,spread,checks,pass:checks.filter(Boolean).length,old,half,d,h};
}
const compareQuarterly=(a,b)=>b.score-a.score||b.m.pass-a.m.pass||b.m.spread-a.m.spread||b.m.growth-a.m.growth||a.ticker.localeCompare(b.ticker);
function rankUniverse(rows,period,data){
 const map=new Map();
 for(const {a,i} of rows){
  const v=period[a[0]],stage=v?v[0]+1:0;
  const timing=stage===3?2:stage===2?1:0;
  for(const [ticker,name,model,role,scope] of a[3]){
   if(map.has(ticker)&&map.get(ticker).timing>=timing)continue;
   const m=measure(data[ticker]),ok=!!(timing&&m&&m.checks[1]&&m.pass>=3);
   map.set(ticker,{ticker,name,theme:a[0],scope:scope||role,i,v,stage,timing,m,ok,score:ok?timing+m.pass:0});
  }
 }
 const all=[...map.values()];
 const ranked=all.filter(x=>x.ok).sort(compareQuarterly);
 return {map,all,ranked,top:ranked.slice(0,10)};
}
// Earnings V1. Four aligned year-on-year comparisons; never divide by a loss.
function profitCurve(series) {
 const changes=series.slice(4).map((now,j)=>{
  const old=series[j];
  if(!old||!now||old[0]<=0||now[0]<=0)return null;
  const [s,p]=now,[a,b]=old;
  return {sales:100*(s/a-1),op:b>0?100*(p/b-1):null,margin:100*(p/s-b/a),positive:p>0,up:s>a&&p>b&&p>0};
 });
 const marks=changes.map((c,i)=>{
  const prev=changes[i-1], prior=changes[i-2];
  if(!c)return [0,'No comparison'];
  if(!c.positive)return [1,'Operating loss or break-even'];
  if(c.op===null)return [2,'Return to profit'];
  if(!c.up)return [5,'Slower sales or profit'];
  if(!prev?.up||prev.op===null)return [2,'First signal'];
  if(c.margin>=0.5&&prev.margin>0&&c.op>prev.op&&c.op>c.sales&&prior?.up&&prior.op!==null&&prev.op>prior.op)
   return [3,'Two increases in growth'];
  if(c.op<prev.op&&prior?.op!=null&&prev.op<prior.op)return [5,'Growth cooling'];
  return [4,'Sustained growth'];
 });
 // Require the complete window for confirmed acceleration.
 if(marks[3][0]===3&&changes.includes(null))marks[3]=[2,'Short history'];
 return {changes,marks};
}
// Publish each new quarter with its own id, label, eight period names,
// sector rows, reviews, source codes, financials, evidence and IPOs.
// New data goes in the release. Never change historical D1 records.
function analyse(input){
 const data={},earnings={};
 for(const [t,series] of Object.entries(input.history)){
  if(series.length!==8||series.some(pair=>pair!==null&&(pair.length!==2||!pair.every(Number.isFinite))))throw Error('Invalid series '+t);
  const pairs=[2,3,6,7].map(i=>series[i]);
  if(pairs.every(Boolean))data[t]=[input.codes[t],...pairs.flat()];
  earnings[t]=profitCurve(series);
 }
 const rows=input.rows.map(([g,...a],i)=>({g,a,i}));
 const {all,top}=rankUniverse(rows,input.reviews,data);
 return {...input,earnings,all,top:top.map(x=>x.ticker),algorithm:'rank-1 / earnings-1'};
}
const archiveDDL='CREATE TABLE IF NOT EXISTS dv_quarter_history (quarter TEXT PRIMARY KEY, version TEXT NOT NULL, saved_at TEXT DEFAULT CURRENT_TIMESTAMP, snapshot TEXT NOT NULL CHECK(json_valid(snapshot)))';
async function archive(db){
 const read=async()=> (await db.prepare('SELECT quarter,snapshot FROM dv_quarter_history WHERE quarter<=? ORDER BY quarter').bind(release.id).all()).results;
 let records;
 try {records=await read()}catch(e){if(!/no such table/i.test(String(e)+String(e.cause)))throw e;await db.prepare(archiveDDL).run();records=await read()}
 if(!records.some(r=>r.quarter===release.id)){
  const result=analyse(release);
  await db.prepare('INSERT OR IGNORE INTO dv_quarter_history(quarter,version,snapshot) VALUES (?,?,?)').bind(result.id,result.algorithm,JSON.stringify(result)).run();
  records=await read();
 }
 if(!records.some(r=>r.quarter===release.id))throw Error('Archive write not verified');
 return records.map(r=>JSON.parse(r.snapshot));
}

// Quarterly rerun: replace only this release with the next FY/Q id, label,
// source mappings, dated reviews and rolling 8-quarter sales/OP pairs (INR cr).
// Advance the months together. Use null for missing periods. Revisit proof for
// each finalist. First successful load archives the release in D1. A repeated
// publish with the same FY/Q always serves the frozen history for that quarter.
// Regression cases: at sales 100 -> 110 and prior OP 10 each quarter,
// OP [10,12,15,20] => J3, [20,20,20,20] => J4, [10,9,9,30] => J2.
const release={
 "id": "2027Q4",
 "label": "Q4 FY27 · Jan–Mar 2027",
 "review": "Dec 2026",
 "months": [
  "Dec 24",
  "Mar 25",
  "Jun 25",
  "Sep 25",
  "Dec 25",
  "Mar 26",
  "Jun 26",
  "Sep 26"
 ],
 "rows": [
  [
   0,
   "Intelligent Electric Drive Systems",
   "Motors, control software and integration for electric two- and three-wheelers",
   "Which companies own the design, win production orders and retain more value per vehicle?",
   [
    [
     "SEDEMAC",
     "SEDEMAC",
     "Controls supplier",
     "Sells motor-control systems to vehicle makers.",
     "Pairs motors with sensorless control. Track production wins and controller revenue per vehicle.",
     "7"
    ],
    [
     "INDNIPPON",
     "India Nippon Electricals",
     "Component supplier",
     "Sells vehicle electronics and ignition products.",
     "Offers traction motors, controllers and converters. Check the share of sales from EV programmes.",
     "6"
    ],
    [
     "SONACOMS",
     "Sona Comstar",
     "Drivetrain supplier",
     "Supplies drivetrain components and electric motors to manufacturers.",
     "Track traction motor volumes, product mix and the share of new orders reaching production.",
     "8"
    ],
    [
     "UNOMINDA",
     "Uno Minda",
     "Supplier · Joint venture",
     "Supplies vehicle systems through its own businesses and joint ventures.",
     "Traction motors feature in its two- and three-wheeler range. Track orders and local production through the Bühler venture.",
     "16"
    ],
    [
     "MINDACORP",
     "Minda Corporation",
     "Supplier · Joint venture",
     "Sells automotive electronics and powertrain components.",
     "Track motor and controller orders separately from chargers and converters. Verify vehicle class before counting revenue.",
     "3"
    ],
    [
     "GREAVESCOT",
     "Greaves Cotton",
     "Supplier & vehicle group",
     "Sells engines and drive systems and participates in EVs through group businesses.",
     "Track motor and controller sales to external customers separately from group vehicle volumes.",
     "4"
    ],
    [
     "TVSMOTOR",
     "TVS Motor",
     "Vehicle manufacturer",
     "Sells scooters and other vehicles through its dealer network.",
     "Integrates the electric drive into its vehicles. Verify which parts it makes and which it sources for each model.",
     "10"
    ],
    [
     "BAJAJ_AUTO",
     "Bajaj Auto",
     "Vehicle manufacturer",
     "Sells two- and three-wheelers including electric models.",
     "In-house motor and controls design can reduce sourcing costs. Check manufacturing scope and margin per vehicle.",
     "1"
    ],
    [
     "M&M",
     "Mahindra & Mahindra",
     "Vehicle manufacturer",
     "Sells last-mile electric vehicles through Mahindra Last Mile Mobility.",
     "Track three-wheeler volumes, sourcing arrangements and drive-system cost per vehicle.",
     "5"
    ]
   ]
  ],
  [
   0,
   "Gas Infrastructure-as-a-Service",
   "Terminals, storage, regasification and cryogenic equipment",
   "How much revenue is contracted, and how much depends on throughput and commodity prices?",
   [
    [
     "AEGISLOG",
     "Aegis Logistics",
     "Logistics operator",
     "Provides LPG sourcing, handling and distribution.",
     "Separate handling income from trading margins. Check overlap with Aegis Vopak before combining exposures.",
     "11"
    ],
    [
     "AEGISVOPAK",
     "Aegis Vopak Terminals",
     "Terminal operator",
     "Operates liquid and gas storage terminals.",
     "Track contracted storage, utilisation and new capacity at each port.",
     "12"
    ],
    [
     "PETRONET",
     "Petronet LNG",
     "Regasification operator",
     "Receives LNG, stores it and converts it back to gas.",
     "Track capacity bookings and actual regasification volumes separately.",
     "13"
    ],
    [
     "LINDEINDIA",
     "Linde India",
     "Industrial gases",
     "Supplies industrial gases and builds on-site supply systems.",
     "Review long-term supply contracts and plant utilisation separately from LPG terminals.",
     "15"
    ],
    [
     "INOXINDIA",
     "INOX India",
     "Equipment supplier",
     "Sells cryogenic tanks and transport equipment.",
     "Benefits from infrastructure construction through equipment orders. Track order conversion rather than terminal fees.",
     "14"
    ]
   ]
  ],
  [
   0,
   "Indigenous Defence Sensors & RF Electronics",
   "Radar, sensing and signal processing",
   "Which qualified systems convert into repeat production orders?",
   [
    [
     "ASTRAMICRO",
     "Astra Microwave",
     "RF electronics",
     "Microwave subsystems"
    ],
    [
     "DATAPATTNS",
     "Data Patterns",
     "Defence electronics",
     "Radar and electronic systems"
    ],
    [
     "TONBO",
     "Tonbo Imaging",
     "Imaging",
     "Thermal and electro-optical sensors"
    ],
    [
     "CENTUM",
     "Centum Electronics",
     "Electronics",
     "High-reliability assemblies"
    ],
    [
     "PARAS",
     "Paras Defence",
     "Optics",
     "Defence optics and electronics"
    ]
   ]
  ],
  [
   0,
   "Defence Electronics & Embedded Systems",
   "Mission electronics and manufacturing",
   "Are programmes moving from development to production?",
   [
    [
     "APOLLO",
     "Apollo Micro Systems",
     "Systems supplier",
     "Mission electronics"
    ],
    [
     "CYIENTDLM",
     "Cyient DLM",
     "Contract manufacturer",
     "Aerospace and defence assemblies"
    ],
    [
     "ZENTEC",
     "Zen Technologies",
     "Defence systems",
     "Simulators and counter-drone systems"
    ]
   ]
  ],
  [
   0,
   "Autonomous Defence & Drones",
   "Unmanned aircraft and engineering services",
   "Which platforms have repeat orders and service revenue?",
   [
    [
     "IDEAFORGE",
     "ideaForge",
     "Drone manufacturer",
     "Unmanned aerial platforms"
    ],
    [
     "CYIENT",
     "Cyient",
     "Engineering services",
     "Aerospace engineering and autonomy exposure"
    ]
   ]
  ],
  [
   0,
   "HVDC & Advanced Grid Infrastructure",
   "Transmission, conversion and grid stability",
   "Which suppliers retain the value in local manufacturing?",
   [
    [
     "GVT&D",
     "GE Vernova T&D India",
     "Grid equipment",
     "High-voltage transmission systems"
    ],
    [
     "POWERINDIA",
     "Hitachi Energy India",
     "Grid technology",
     "HVDC and grid integration"
    ],
    [
     "ENRIN",
     "Siemens Energy India",
     "Power equipment",
     "Grid technologies"
    ],
    [
     "QPOWER",
     "Quality Power",
     "Electrical equipment",
     "High-voltage components"
    ]
   ]
  ],
  [
   0,
   "AI Optical Fibre & Preforms",
   "Fibre manufacturing and network expansion",
   "Is utilisation rising alongside realisations per kilometre?",
   [
    [
     "HFCL",
     "HFCL",
     "Telecom equipment",
     "Fibre cables and preform integration"
    ],
    [
     "STLTECH",
     "Sterlite Technologies",
     "Optical networks",
     "Optical fibre and connectivity"
    ]
   ]
  ],
  [
   0,
   "AI Optical Interconnects & Photonics",
   "Optical transport and packaging",
   "Are customer trials becoming commercial shipments?",
   [
    [
     "IZMO",
     "IZMO",
     "Technology services",
     "Photonics packaging exposure"
    ],
    [
     "TEJASNET",
     "Tejas Networks",
     "Telecom equipment",
     "Optical transmission systems"
    ]
   ]
  ],
  [
   0,
   "Advanced PCB & HDI Fabrication",
   "Local fabrication of complex bare boards",
   "Which plants have commercial yields and customers?",
   [
    [
     "KAYNES",
     "Kaynes Technology",
     "Electronics manufacturing",
     "PCB fabrication expansion"
    ],
    [
     "AMBER",
     "Amber Enterprises",
     "Manufacturing group",
     "PCB exposure through group businesses"
    ],
    [
     "BCCFUBA",
     "BCC Fuba",
     "PCB manufacturer",
     "Bare boards and eligibility for the size filter"
    ]
   ]
  ],
  [
   0,
   "Advanced Electronics Manufacturing",
   "Assembly and integrated manufacturing",
   "Do margins and local content rise with volume?",
   [
    [
     "SYRMA",
     "Syrma SGS Technology",
     "Contract manufacturing",
     "Electronic systems and assemblies"
    ],
    [
     "SAHASRA",
     "Sahasra Electronic Solutions",
     "Electronics supplier",
     "PCB assembly and electronic products"
    ]
   ]
  ],
  [
   0,
   "AI Data Centre Liquid Cooling",
   "Fluid connections for higher rack densities",
   "Can we isolate cooling-specific revenue?",
   [
    [
     "AEROFLEX",
     "Aeroflex Industries",
     "Industrial components",
     "Flexible metallic hoses for cooling applications"
    ]
   ]
  ],
  [
   0,
   "Indigenous AI Servers & HPC",
   "Server design and high-performance computing",
   "Does local engineering protect gross margin?",
   [
    [
     "NETWEB",
     "Netweb Technologies",
     "Computing systems",
     "High-performance servers and AI infrastructure"
    ]
   ]
  ],
  [
   0,
   "Semiconductor Equipment & Precision Subsystems",
   "Precision components for equipment makers",
   "Which customers have qualified these parts for repeat production?",
   [
    [
     "ASMTEC",
     "ASM Technologies",
     "Engineering services",
     "Semiconductor equipment engineering"
    ],
    [
     "MILLWORKS",
     "Millworks Technologies",
     "Precision engineering",
     "Machined parts for semiconductor equipment"
    ],
    [
     "UNIMECH",
     "Unimech Aerospace",
     "Precision manufacturing",
     "Adjacent precision capabilities and semiconductor orders"
    ],
    [
     "MTARTECH",
     "MTAR Technologies",
     "Engineering supplier",
     "Adjacent complex assemblies and qualification progress"
    ]
   ]
  ],
  [
   0,
   "Precision Castings & Forgings",
   "Critical parts for engines, aerospace and energy",
   "Are higher-value parts improving returns on new capacity?",
   [
    [
     "HAPPYFORGE",
     "Happy Forgings",
     "Forgings",
     "Machined components"
    ],
    [
     "CRAFTSMAN",
     "Craftsman Automation",
     "Manufacturing",
     "Machining and casting capacity"
    ],
    [
     "BHARATFORG",
     "Bharat Forge",
     "Forgings",
     "Industrial and vehicle components"
    ],
    [
     "PTCIL",
     "PTC Industries",
     "Metallurgy",
     "Precision alloy castings"
    ],
    [
     "INVPRECQ",
     "Investment & Precision Castings",
     "Foundry",
     "Investment castings"
    ],
    [
     "SANSERA",
     "Sansera Engineering",
     "Precision manufacturing",
     "Engineered components"
    ]
   ]
  ],
  [
   0,
   "Battery Electrolytes & Advanced Materials",
   "Specialty inputs for cell manufacturing",
   "Are customer approvals translating to offtake?",
   [
    [
     "NEOGEN",
     "Neogen Chemicals",
     "Specialty chemicals",
     "Electrolyte salts and formulations"
    ],
    [
     "FLUOROCHEM",
     "Gujarat Fluorochemicals",
     "Fluorochemicals",
     "Battery materials through group businesses"
    ]
   ]
  ],
  [
   0,
   "Battery Energy Storage Systems",
   "Grid storage projects and battery packs",
   "Which participants retain margins after financing and warranties?",
   [
    [
     "PACEDIGITK",
     "Pace Digitek",
     "Project developer",
     "Utility-scale battery storage"
    ],
    [
     "KABRAEXTRU",
     "Kabra Extrusiontechnik",
     "Industrial equipment group",
     "Battery packs through Battrixx"
    ]
   ]
  ],
  [
   0,
   "Bearings & Rotating Components",
   "Precision motion and high-specification parts",
   "Are new qualifications expanding the addressable market?",
   [
    [
     "HARSHA",
     "Harsha Engineers",
     "Precision engineering",
     "Bearing cages"
    ],
    [
     "NRBBEARING",
     "NRB Bearings",
     "Bearings",
     "Needle and roller bearings"
    ],
    [
     "ROLEXRINGS",
     "Rolex Rings",
     "Forgings",
     "Bearing rings"
    ],
    [
     "SANSERA",
     "Sansera Engineering",
     "Precision manufacturing",
     "Machined rotating components"
    ]
   ]
  ],
  [
   0,
   "Precision CNC Machine Tools",
   "Domestic machine tools and industrial automation",
   "Are orders becoming deliveries and operating cash flow?",
   [
    [
     "MACPOWER",
     "Macpower CNC Machines",
     "Capital equipment",
     "CNC turning and machining centres"
    ],
    [
     "JYOTICNC",
     "Jyoti CNC Automation",
     "Capital equipment",
     "Advanced machining systems"
    ]
   ]
  ],
  [
   1,
   "Digital Payments & Merchant Infrastructure",
   "Payments, merchant devices and services",
   "Which businesses earn recurring fees after incentives?",
   [
    [
     "PAYTM",
     "One97 Communications · Paytm",
     "Payments platform",
     "Merchant devices and payment services"
    ],
    [
     "PINELABS",
     "Pine Labs",
     "Merchant platform",
     "Checkout and merchant technology"
    ],
    [
     "MOBIKWIK",
     "One MobiKwik Systems",
     "Digital finance",
     "Payments and financial distribution"
    ]
   ]
  ],
  [
   1,
   "Investing & Capital Market Platforms",
   "Brokerage, exchanges and depositories",
   "How much income depends on trading activity rather than assets held?",
   [
    [
     "GROWW",
     "Groww · Billionbrains Garage Ventures",
     "Investment platform",
     "Retail brokerage and investment distribution"
    ],
    [
     "NSE",
     "National Stock Exchange of India",
     "Exchange",
     "Equity and derivatives trading"
    ],
    [
     "BSE",
     "BSE",
     "Exchange",
     "Trading and listing services"
    ],
    [
     "MCX",
     "Multi Commodity Exchange",
     "Exchange",
     "Commodity derivatives"
    ],
    [
     "CDSL",
     "Central Depository Services",
     "Depository",
     "Demat accounts and securities servicing"
    ]
   ]
  ]
 ],
 "reviews": {
  "Intelligent Electric Drive Systems": [
   1,
   "Electric drives",
   "SEDEMAC passed five million cumulative scooter controllers in October. The total combines starter-generator and EV units. Pure EV traction growth remains unclear.",
   "Separate EV motor volumes from starter controls and verify margins.",
   "https://nsearchives.nseindia.com/corporate/SEDEMAC2007_03112026214633_20261103-IntimationofPressRelease.pdf#page=2"
  ],
  "Gas Infrastructure-as-a-Service": [
   2,
   "Gas infrastructure",
   "Aegis Vopak reported Q2 FY27 revenue up 17% and EBITDA up 22% as new capacity ramped. The figures also include liquids.",
   "Check gas-only utilisation, contracted throughput and cash returns at the new terminals.",
   "https://nsearchives.nseindia.com/corporate/AEGISCHEM_10112026224806_ALL_Earning_callCV_Transcript_Signed.pdf#page=5"
  ],
  "Indigenous Defence Sensors & RF Electronics": [
   1,
   "Defence sensors & RF",
   "Data Patterns recorded ₹133 crore of Q2 operating revenue against ₹307 crore a year earlier. Lumpy deliveries obscure the timing of an upturn.",
   "Look for accepted deliveries and collections across at least two suppliers.",
   "https://nsearchives.nseindia.com/corporate/Datapatterns_06112026184749_OutcomeofBoardMeeting06Nov2026.pdf#page=5"
  ],
  "Defence Electronics & Embedded Systems": [
   3,
   "Defence electronics",
   "Cyient DLM reported a record order book and 9.5% year-on-year EBITDA growth in Q2. Defence is only part of the business.",
   "Check repeat programme revenue and margins specific to defence.",
   "https://www.cyientdlm.com/press-releases/cyient-dlm-announces-q2-fy27-results/"
  ],
  "Autonomous Defence & Drones": [
   2,
   "Autonomous drones",
   "ideaForge reported positive H1 FY27 profit after tax and executed over half its opening order book. One large delivery cycle could explain the turn.",
   "Check whether new orders replace deliveries and cash collections follow.",
   "https://nsearchives.nseindia.com/corporate/IDEAFORGE_02112026204624_Press_Release_02112026.pdf#page=2"
  ],
  "HVDC & Advanced Grid Infrastructure": [
   3,
   "HVDC & grid",
   "Hitachi Energy India reported a record Q2 FY27 backlog. Non-HVDC orders also grew, so the broader grid cycle matters.",
   "Separate HVDC conversion and local value added from the wider order book.",
   "https://www.hitachienergy.com/in/en/news-and-events/press-releases/2026/11/hitachi-energy-india-limited-delivers-strong-q2fy27-performance-strong-market-momentum-drives-orders-revenue-growth-and-record-backlog"
  ],
  "AI Optical Fibre & Preforms": [
   3,
   "Optical fibre",
   "STL reported record Q2 FY27 revenue, EBITDA and open orders. These totals include products beyond preforms.",
   "Check fibre utilisation and revenue per kilometre.",
   "https://stl.tech/press-release/stl-achieves-record-q2-fy27-with-highest-ever-revenue-ebitda-and-open-order-book/"
  ],
  "AI Optical Interconnects & Photonics": [
   0,
   "Optical interconnects",
   "IZMO described a larger packaging proposal including silicon photonics in December. Approvals and funding remained open.",
   "Look for financing, qualified customers and commercial shipments.",
   "https://nsearchives.nseindia.com/corporate/IZMO_14122026093318_Intimation.pdf#page=17"
  ],
  "Advanced PCB & HDI Fabrication": [
   1,
   "Advanced PCBs",
   "A December rating disclosure for Kaynes described PCB trials and expected commercial production in Q4 FY27. Expected output is still a forecast.",
   "Check board yields, customer acceptance and paid repeat shipments.",
   "https://nsearchives.nseindia.com/corporate/KAYNESTECH_05122026151605_CreditRating.pdf#page=4"
  ],
  "Advanced Electronics Manufacturing": [
   3,
   "Electronics assembly",
   "Syrma reported Q2 FY27 revenue up 73% and operating EBITDA up 68% year on year. Volume is growing faster than profit.",
   "Check cash conversion and customer mix as volumes expand.",
   "https://nsearchives.nseindia.com/corporate/SYRMASGS_06112026164904_EarningsCallTranscriptReg30September3026Signed.pdf#page=6"
  ],
  "AI Data Centre Liquid Cooling": [
   2,
   "Liquid cooling",
   "Aeroflex reported a long-term US supply agreement and orders for data-centre cooling components. The revenue split remains unclear.",
   "Confirm shipments, repeat orders and gross margins for cooling products.",
   "https://nsearchives.nseindia.com/corporate/SATINDUSTRIES_04112026190725_Investor_ppt_outcome.pdf#page=11"
  ],
  "Indigenous AI Servers & HPC": [
   3,
   "AI servers & HPC",
   "Netweb reported AI systems at 59.9% of H1 FY27 operating revenue. A few large projects can make growth uneven.",
   "Check repeat commercial orders outside major public projects.",
   "https://nsearchives.nseindia.in/corporate/NETWEB1234_24102026163230_Press_release_30092026.pdf#page=2"
  ],
  "Semiconductor Equipment & Precision Subsystems": [
   2,
   "Chip equipment",
   "ASM reported 74% company-wide revenue growth in Q2 FY27. Our December review identified early localisation opportunities. Segment profitability is unresolved.",
   "Verify recurring equipment orders from independent customers and segment margins.",
   "https://asmltd.com/wp-content/uploads/2026/12/Reg.-30-Investors-Presentation-for-the-quarter-ended-September-30-2026.pdf#page=7"
  ],
  "Precision Castings & Forgings": [
   1,
   "Castings & forgings",
   "Happy Forgings cited about ₹300 crore of data-centre application orders in November. Orders can precede earnings by several quarters.",
   "Check shipment dates, utilisation and margins on the new programmes.",
   "https://nsearchives.nseindia.com/corporate/9876964720_13112026122617_TranscriptEarningscall13112026.pdf#page=9"
  ],
  "Battery Electrolytes & Advanced Materials": [
   0,
   "Battery materials",
   "Neogen discussed customer sample testing and the transfer of approvals to a new facility in November.",
   "Verify plant-specific approvals and contracted volumes.",
   "https://nsearchives.nseindia.com/corporate/NEOGEN_08112026234145_Transcript.pdf#page=17"
  ],
  "Battery Energy Storage Systems": [
   1,
   "Battery storage",
   "Pace Digitek doubled annual battery storage manufacturing capacity to 5 GWh in August. Capacity alone cannot establish profitable demand.",
   "Check commissioned projects, payments and warranty provisions.",
   "https://pacedigitek.com/Pace%20pdfs/Press%20Releases/Press%20Release%20Documents/Press%20Release_31.10.2026.pdf#page=3"
  ],
  "Bearings & Rotating Components": [
   1,
   "Precision bearings",
   "Harsha Engineers anticipated a second-half ramp in large bearing cages. This is management guidance.",
   "Confirm realised volumes and margins in the next results.",
   "https://nsearchives.nseindia.com/corporate/Harsha_06112026142552_Transcript_of_Earning_Call_Q2FY2027.pdf#page=4"
  ],
  "Precision CNC Machine Tools": [
   3,
   "CNC machine tools",
   "Jyoti CNC reported ₹602 crore of Q2 FY27 operating revenue versus ₹508 crore a year earlier. Its commercial base is already substantial.",
   "Check receivables and operating cash flow against equipment deliveries.",
   "https://nsearchives.nseindia.com/corporate/JYOTICNC_NSE_03112026115810_Outcome_of_BM_03112026.pdf#page=11"
  ],
  "Digital Payments & Merchant Infrastructure": [
   4,
   "Digital payments",
   "Paytm reported 1.64 crore merchant subscriptions in September, up 27 lakh year on year. This is an established distribution network.",
   "Check retention and contribution per device after incentives.",
   "https://paytm.com/document/ir/financial-results/fy2026-27/Paytm_Q2-FY-27--INR.pdf#page=1"
  ],
  "Investing & Capital Market Platforms": [
   4,
   "Investing platforms",
   "Groww tracks customers and assets across multiple platforms. Its user totals can overlap across platforms.",
   "Check revenue per active client and retained assets through a quieter trading period.",
   "https://groww.in/investor-relations"
  ]
 },
 "sources": [
  "https://www.tvsmotor.com/media/press-release/prime-minister-at-the-tvs-motor-pavilion",
  "https://www.bajajauto.com/-/media/images/bajajauto/media-kit/press-release/new-annual-reports/fy2025-26/bajaj-auto-annual-report-2025-26.pdf#page=40",
  "https://archives.nseindia.com/corporate/UNOMINDA_10112022132854_Press_Release_JV_with_Buehler_Motors.pdf#page=2",
  "https://sparkminda.com/products-and-solutions/electric-vehicle-mobility-division",
  "https://greavescotton.com/mobility-solutions/e-powertrain/",
  "https://www.mahindra.com/sites/default/files/2026-02/SEIntimationLaunchofUdo12022026.pdf#page=5",
  "https://indianippon.com/about-us",
  "https://www.sedemac.com/motors",
  "https://www.bseindia.com/bseplus/AnnualReport/543300/73238543300.pdf#page=26",
  "https://bsmedia.business-standard.com/_media/bs/data/announcements/bse/30012026/7c1a4d1f-7137-4db7-99c7-f44f6583cc3f.pdf#page=1",
  "https://www.tvsmotor.com/-/media/89eede0275954900b9f7e2ebc129c354.ashx#page=13",
  "https://aegisindia.com/gas-logistics-enquiry/",
  "https://www.aegisvopak.com/",
  "https://petronetlng.in/web/pertonetlng/dahej-terminal",
  "https://www.inoxcva.com/rigid-chassis-tanks.php",
  "https://www.linde.in/news-and-media/local-news/2024/linde-signs-agreements-to-de-captivate-two-air-separation-units",
  "https://www.unominda.com/uploads/investor/Invites_announcement/Uno%20Minda%20Investor%20Presentation%20Q2%20FY27.pdf#page=27"
 ],
 "codes": {
  "SEDEMAC": "SEDEMAC",
  "SONACOMS": "SONACOMS",
  "UNOMINDA": "UNOMINDA",
  "MINDACORP": "MINDACORP",
  "GREAVESCOT": "GREAVESCOT",
  "TVSMOTOR": "TVSMOTOR",
  "BAJAJ_AUTO": "BAJAJ-AUTO",
  "M&M": "M&M",
  "AEGISLOG": "AEGISLOG",
  "AEGISVOPAK": "AEGISVOPAK",
  "PETRONET": "PETRONET",
  "LINDEINDIA": "LINDEINDIA",
  "INOXINDIA": "INOXINDIA",
  "ASTRAMICRO": "ASTRAMICRO",
  "DATAPATTNS": "DATAPATTNS",
  "TONBO": "TONBO",
  "CENTUM": "CENTUM",
  "PARAS": "PARAS",
  "IDEAFORGE": "IDEAFORGE",
  "CYIENT": "CYIENT",
  "KAYNES": "KAYNES",
  "AMBER": "AMBER",
  "BCCFUBA": "517246",
  "AEROFLEX": "AEROFLEX",
  "ASMTEC": "526433",
  "UNIMECH": "UNIMECH",
  "HAPPYFORGE": "HAPPYFORGE",
  "CRAFTSMAN": "CRAFTSMAN",
  "BHARATFORG": "BHARATFORG",
  "PTCIL": "PTCIL",
  "INVPRECQ": "INVPRECQ",
  "SANSERA": "SANSERA",
  "PACEDIGITK": "PACEDIGITK",
  "KABRAEXTRU": "KABRAEXTRU",
  "HARSHA": "HARSHA",
  "NRBBEARING": "NRBBEARING",
  "ROLEXRINGS": "ROLEXRINGS",
  "MACPOWER": "MACPOWER",
  "JYOTICNC": "JYOTICNC",
  "NEOGEN": "NEOGEN",
  "FLUOROCHEM": "FLUOROCHEM",
  "INDNIPPON": "INDNIPPON",
  "MTARTECH": "MTARTECH"
 },
 "history": {
  "SEDEMAC": [
   null,
   [
    180,
    28
   ],
   [
    217,
    43
   ],
   [
    286,
    61
   ],
   [
    267,
    51
   ],
   [
    288,
    60
   ],
   [
    310,
    59
   ],
   [
    401,
    76
   ]
  ],
  "SONACOMS": [
   [
    868,
    234
   ],
   [
    865,
    231
   ],
   [
    854,
    206
   ],
   [
    1138,
    284
   ],
   [
    1200,
    296
   ],
   [
    1258,
    296
   ],
   [
    1301,
    293
   ],
   [
    1536,
    346
   ]
  ],
  "UNOMINDA": [
   [
    4184,
    457
   ],
   [
    4528,
    527
   ],
   [
    4489,
    543
   ],
   [
    4814,
    552
   ],
   [
    5018,
    554
   ],
   [
    5336,
    603
   ],
   [
    5557,
    572
   ],
   [
    6655,
    733
   ]
  ],
  "MINDACORP": [
   [
    1253,
    144
   ],
   [
    1321,
    153
   ],
   [
    1386,
    156
   ],
   [
    1535,
    178
   ],
   [
    1560,
    184
   ],
   [
    1704,
    203
   ],
   [
    1846,
    212
   ],
   [
    2189,
    257
   ]
  ],
  "GREAVESCOT": [
   [
    751,
    40
   ],
   [
    823,
    46
   ],
   [
    745,
    57
   ],
   [
    815,
    52
   ],
   [
    875,
    62
   ],
   [
    1000,
    68
   ],
   [
    974,
    56
   ],
   [
    1176,
    73
   ]
  ],
  "TVSMOTOR": [
   [
    11035,
    1633
   ],
   [
    11542,
    1904
   ],
   [
    12210,
    1803
   ],
   [
    14051,
    2110
   ],
   [
    14756,
    2267
   ],
   [
    15053,
    2172
   ],
   [
    16296,
    2343
   ],
   [
    19474,
    2721
   ]
  ],
  "BAJAJ_AUTO": [
   [
    13169,
    2751
   ],
   [
    12646,
    2358
   ],
   [
    13133,
    2793
   ],
   [
    15735,
    2829
   ],
   [
    16204,
    3730
   ],
   [
    17832,
    3075
   ],
   [
    21689,
    4528
   ],
   [
    25126,
    4896
   ]
  ],
  "M&M": [
   [
    41470,
    8231
   ],
   [
    42599,
    7942
   ],
   [
    45529,
    8412
   ],
   [
    46106,
    8940
   ],
   [
    52100,
    10160
   ],
   [
    54982,
    10127
   ],
   [
    58188,
    10827
   ],
   [
    57553,
    10221
   ]
  ],
  "AEGISLOG": [
   [
    1707,
    233
   ],
   [
    1705,
    409
   ],
   [
    1719,
    240
   ],
   [
    2294,
    291
   ],
   [
    1725,
    297
   ],
   [
    2594,
    624
   ],
   [
    2357,
    714
   ],
   [
    2213,
    434
   ]
  ],
  "AEGISVOPAK": [
   [
    162,
    119
   ],
   [
    199,
    144
   ],
   [
    208,
    155
   ],
   [
    232,
    173
   ],
   [
    239,
    179
   ],
   [
    243,
    179
   ],
   [
    234,
    179
   ],
   [
    271,
    212
   ]
  ],
  "PETRONET": [
   [
    12227,
    1247
   ],
   [
    12316,
    1512
   ],
   [
    11880,
    1159
   ],
   [
    11009,
    1117
   ],
   [
    11164,
    1198
   ],
   [
    9442,
    1861
   ],
   [
    5558,
    1535
   ],
   [
    7202,
    1662
   ]
  ],
  "LINDEINDIA": [
   [
    606,
    192
   ],
   [
    592,
    210
   ],
   [
    571,
    197
   ],
   [
    644,
    282
   ],
   [
    701,
    257
   ],
   [
    614,
    173
   ],
   [
    694,
    201
   ],
   [
    723,
    232
   ]
  ],
  "INOXINDIA": [
   [
    334,
    69
   ],
   [
    369,
    81
   ],
   [
    340,
    76
   ],
   [
    358,
    78
   ],
   [
    429,
    94
   ],
   [
    461,
    95
   ],
   [
    371,
    76
   ],
   [
    456,
    89
   ]
  ],
  "ASTRAMICRO": [
   [
    259,
    76
   ],
   [
    408,
    118
   ],
   [
    200,
    41
   ],
   [
    215,
    48
   ],
   [
    260,
    83
   ],
   [
    488,
    161
   ],
   [
    177,
    33
   ],
   [
    263,
    88
   ]
  ],
  "DATAPATTNS": [
   [
    117,
    54
   ],
   [
    396,
    149
   ],
   [
    99,
    32
   ],
   [
    307,
    68
   ],
   [
    173,
    81
   ],
   [
    345,
    193
   ],
   [
    116,
    31
   ],
   [
    133,
    31
   ]
  ],
  "TONBO": [
   null,
   null,
   [
    69,
    15
   ],
   [
    9,
    -3
   ],
   null,
   null,
   [
    36,
    -13
   ],
   [
    183,
    44
   ]
  ],
  "CENTUM": [
   [
    273,
    27
   ],
   [
    267,
    46
   ],
   [
    179,
    28
   ],
   [
    277,
    20
   ],
   [
    237,
    32
   ],
   [
    340,
    49
   ],
   [
    204,
    24
   ],
   [
    312,
    40
   ]
  ],
  "PARAS": [
   [
    86,
    22
   ],
   [
    108,
    28
   ],
   [
    93,
    22
   ],
   [
    106,
    30
   ],
   [
    106,
    26
   ],
   [
    171,
    43
   ],
   [
    128,
    32
   ],
   [
    151,
    45
   ]
  ],
  "IDEAFORGE": [
   [
    17.61,
    -17.47
   ],
   [
    20.31,
    -21.85
   ],
   [
    12.78,
    -19.08
   ],
   [
    40.76,
    -11.28
   ],
   [
    31.55,
    -26.53
   ],
   [
    141.04,
    61.71
   ],
   [
    68.59,
    2.33
   ],
   [
    91.29,
    16.96
   ]
  ],
  "CYIENT": [
   [
    1926,
    278
   ],
   [
    1909,
    298
   ],
   [
    1712,
    228
   ],
   [
    1781,
    214
   ],
   [
    1848,
    235
   ],
   [
    1927,
    222
   ],
   [
    2076,
    263
   ],
   [
    2235,
    309
   ]
  ],
  "KAYNES": [
   [
    661,
    94
   ],
   [
    984,
    168
   ],
   [
    673,
    113
   ],
   [
    912,
    147
   ],
   [
    804,
    119
   ],
   [
    1243,
    194
   ],
   [
    946,
    138
   ],
   [
    953,
    120
   ]
  ],
  "AMBER": [
   [
    2133,
    150
   ],
   [
    3754,
    282
   ],
   [
    3449,
    250
   ],
   [
    1647,
    84
   ],
   [
    2943,
    237
   ],
   [
    4148,
    291
   ],
   [
    3888,
    312
   ],
   [
    2627,
    98
   ]
  ],
  "BCCFUBA": [
   [
    13.4,
    2.18
   ],
   [
    12.72,
    1.76
   ],
   [
    15.5,
    2.48
   ],
   [
    17.01,
    2.63
   ],
   [
    17.29,
    2.43
   ],
   [
    22.85,
    3.17
   ],
   [
    25.27,
    5.9
   ],
   [
    29.58,
    5.81
   ]
  ],
  "AEROFLEX": [
   [
    100,
    22
   ],
   [
    92,
    19
   ],
   [
    84,
    15
   ],
   [
    111,
    26
   ],
   [
    121,
    28
   ],
   [
    126,
    30
   ],
   [
    145,
    33
   ],
   [
    207,
    50
   ]
  ],
  "ASMTEC": [
   [
    65,
    12
   ],
   [
    115,
    25
   ],
   [
    123,
    26
   ],
   [
    154,
    30
   ],
   [
    116,
    19
   ],
   [
    135,
    25
   ],
   [
    199,
    46
   ],
   [
    268,
    59
   ]
  ],
  "UNIMECH": [
   [
    54,
    16
   ],
   [
    68,
    28
   ],
   [
    63,
    20
   ],
   [
    62,
    19
   ],
   [
    34,
    2
   ],
   [
    82,
    35
   ],
   [
    108,
    39
   ],
   [
    123,
    49
   ]
  ],
  "HAPPYFORGE": [
   [
    354,
    101
   ],
   [
    352,
    102
   ],
   [
    354,
    101
   ],
   [
    377,
    116
   ],
   [
    391,
    120
   ],
   [
    424,
    133
   ],
   [
    449,
    141
   ],
   [
    501,
    153
   ]
  ],
  "CRAFTSMAN": [
   [
    1576,
    199
   ],
   [
    1749,
    244
   ],
   [
    1784,
    265
   ],
   [
    2002,
    302
   ],
   [
    2057,
    312
   ],
   [
    2226,
    359
   ],
   [
    2432,
    384
   ],
   [
    2945,
    392
   ]
  ],
  "BHARATFORG": [
   [
    3476,
    623
   ],
   [
    3853,
    679
   ],
   [
    3909,
    670
   ],
   [
    4032,
    724
   ],
   [
    4343,
    746
   ],
   [
    4528,
    777
   ],
   [
    4640,
    698
   ],
   [
    4870,
    762
   ]
  ],
  "PTCIL": [
   [
    67,
    15
   ],
   [
    122,
    29
   ],
   [
    97,
    9
   ],
   [
    125,
    26
   ],
   [
    156,
    25
   ],
   [
    225,
    73
   ],
   [
    192,
    49
   ],
   [
    224,
    56
   ]
  ],
  "INVPRECQ": [
   [
    39.6,
    4.05
   ],
   [
    42.51,
    6.05
   ],
   [
    44.09,
    6.4
   ],
   [
    44.09,
    7.33
   ],
   [
    47.36,
    7.97
   ],
   [
    50.73,
    9.21
   ],
   [
    53.38,
    11.06
   ],
   [
    58,
    12.7
   ]
  ],
  "SANSERA": [
   [
    728,
    127
   ],
   [
    782,
    127
   ],
   [
    766,
    131
   ],
   [
    825,
    142
   ],
   [
    908,
    162
   ],
   [
    999,
    193
   ],
   [
    1021,
    196
   ],
   [
    1091,
    210
   ]
  ],
  "PACEDIGITK": [
   [
    567,
    121
   ],
   [
    683,
    76
   ],
   [
    367,
    80
   ],
   [
    533,
    94
   ],
   [
    644,
    118
   ],
   [
    1097,
    163
   ],
   [
    555,
    86
   ],
   [
    808,
    159
   ]
  ],
  "KABRAEXTRU": [
   [
    121.17,
    14.03
   ],
   [
    139.54,
    4.35
   ],
   [
    85.97,
    -2.97
   ],
   [
    134.6,
    8.97
   ],
   [
    110.34,
    1.49
   ],
   [
    120.15,
    2.94
   ],
   [
    124.49,
    6.2
   ],
   [
    220.96,
    17.39
   ]
  ],
  "HARSHA": [
   [
    339,
    43
   ],
   [
    373,
    35
   ],
   [
    365,
    55
   ],
   [
    378,
    54
   ],
   [
    409,
    57
   ],
   [
    474,
    73
   ],
   [
    457,
    67
   ],
   [
    440,
    75
   ]
  ],
  "NRBBEARING": [
   [
    279,
    45
   ],
   [
    329,
    60
   ],
   [
    310,
    51
   ],
   [
    325,
    54
   ],
   [
    328,
    60
   ],
   [
    372,
    67
   ],
   [
    370,
    64
   ],
   [
    386,
    67
   ]
  ],
  "ROLEXRINGS": [
   [
    260,
    51
   ],
   [
    284,
    52
   ],
   [
    292,
    62
   ],
   [
    271,
    55
   ],
   [
    275,
    58
   ],
   [
    306,
    56
   ],
   [
    304,
    69
   ],
   [
    389,
    94
   ]
  ],
  "MACPOWER": [
   [
    60,
    8
   ],
   [
    80,
    14
   ],
   [
    61,
    8
   ],
   [
    86,
    14
   ],
   [
    86,
    16
   ],
   [
    100,
    16
   ],
   [
    95,
    15
   ],
   [
    120,
    20
   ]
  ],
  "JYOTICNC": [
   [
    450,
    113
   ],
   [
    576,
    178
   ],
   [
    410,
    100
   ],
   [
    508,
    125
   ],
   [
    576,
    155
   ],
   [
    599,
    147
   ],
   [
    508,
    109
   ],
   [
    602,
    131
   ]
  ],
  "NEOGEN": [
   [
    201.43,
    34.64
   ],
   [
    202.82,
    36.38
   ],
   [
    186.73,
    31.51
   ],
   [
    208.66,
    29.96
   ],
   [
    220.02,
    31.9
   ],
   [
    246.56,
    43.91
   ],
   [
    250.29,
    48.23
   ],
   [
    295.96,
    45.32
   ]
  ],
  "FLUOROCHEM": [
   [
    1148,
    294
   ],
   [
    1225,
    306
   ],
   [
    1281,
    344
   ],
   [
    1210,
    364
   ],
   [
    1136,
    275
   ],
   [
    1369,
    307
   ],
   [
    1588,
    426
   ],
   [
    1760,
    473
   ]
  ],
  "INDNIPPON": [
   [
    187,
    17
   ],
   [
    210,
    24
   ],
   [
    225,
    23
   ],
   [
    273,
    30
   ],
   [
    272,
    29
   ],
   [
    299,
    37
   ],
   [
    304,
    32
   ],
   [
    347,
    33
   ]
  ],
  "MTARTECH": [
   [
    174,
    33
   ],
   [
    183,
    34
   ],
   [
    156.6,
    28.4
   ],
   [
    135.6,
    17
   ],
   [
    278,
    64
   ],
   [
    306,
    62
   ],
   [
    360.7,
    85.1
   ],
   [
    406.8,
    99.2
   ]
  ]
 },
 "proof": {
  "IDEAFORGE": [
   "Confirmed",
   "Drone platform deliveries and order execution are disclosed. Watch for replenishment.",
   "https://ideaforgetech.com/uploads/Other/Transcriptfinal_website_1794374307.pdf#page=7"
  ],
  "MTARTECH": [
   "Watch",
   "Precision manufacturing is adjacent. The filing does not establish that semiconductor equipment drove earnings.",
   "https://mtar.in/wp-content/uploads/2026/11/Transcript-of-Earning-Call-held-on-30.10.2026.pdf#page=10"
  ],
  "UNIMECH": [
   "Emerging",
   "Semiconductor equipment appears in the order book. Check conversion to billings.",
   "https://www.unimechaerospace.com/documents/FinancialResults/InvestorPresentations/2026-27/Q2.pdf#page=7"
  ],
  "AEGISVOPAK": [
   "Confirmed",
   "Operates LPG terminals. Group figures also cover liquid storage.",
   "https://www.aegisvopak.com/"
  ],
  "ASMTEC": [
   "Confirmed",
   "Provides engineering to semiconductor equipment makers. Segment profit is not isolated.",
   "https://asmltd.com/semiconductor/"
  ],
  "CYIENT": [
   "Watch",
   "A historical drone deployment is documented. Current defence drone sales need confirmation.",
   "https://www.cyient.com/news/2020/4/cyient-provides-drone-based-surveillance-technology-to-support-telangana-state-police-in-implementing-covid-19-lockdown"
  ],
  "AEROFLEX": [
   "Confirmed",
   "The company reports liquid cooling revenue in H1 FY27. Check repeat orders and margins.",
   "https://www.aeroflexindia.com/uploads/topics/bfce073f-8cf6-4b59-97ad-352446c6e5db.pdf#page=2"
  ],
  "TONBO": [
   "Confirmed",
   "Supplies thermal imaging and targeting systems. The sensor link is direct.",
   "https://tonboimaging.com/defense/"
  ],
  "ASTRAMICRO": [
   "Confirmed",
   "Disclosed radar production and development orders. Track deliveries and collections.",
   "https://astramwp.com/wp-content/uploads/2026/11/Investor-Presentation.pdf#page=6"
  ],
  "CENTUM": [
   "Confirmed",
   "Manufactures radar transmit/receive modules and RF amplifiers. Check the sales mix.",
   "https://www.centumelectronics.com/our-sectors/defence/"
  ]
 },
 "ipos": [
  [
   "INOX Air Products",
   "Industrial gases",
   "DRHP filed",
   "SEBI published an addendum to the draft prospectus in December 2026.",
   "Watch for the RHP, issue dates and price band.",
   "SEBI · Addendum",
   "https://www.sebi.gov.in/filings/public-issues/dec-2026/inox-air-products-limited-addendum-to-drhp_106339.html"
  ],
  [
   "Chara Technologies",
   "Intelligent Electric Drive Systems",
   "Private watch",
   "Electric motor technology for mobility and industrial applications. No IPO filing verified.",
   "Look for an issuer announcement or a public filing.",
   "Company profile",
   "https://www.chara.co.in/about-us"
  ]
 ]
};
// Dhanvarsha — The Satellite
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// PVM v1, observation only. Publish a new ISO Thursday + quarter and frozen inputs each week.
// c = 14 weekly closes oldest first including Thursday. h = highest high of 13 completed weeks.
// base = previous EMA10, EMA21, Wilder gain and loss (14). vol = ten prior comparable
// four-session share volumes then current. days = current daily volumes. a = FY24..26
// EBIT, tax %, equity, debt, liquid investments. q overrides quarterly series for exceptions.
// For partial windows h is a lower bound and limit a conservative closing price ceiling.
// Only trusted releases can populate D1. No public data mutation or broker endpoints.
function pvmSignal(d,price,rv){
 const [fast,slow,g,l]=d.base,chg=price-d.c.at(-2);
 const avg=(v,n)=>v+2*(price-v)/(n+1);
 const e10=avg(fast,10),e21=avg(slow,21);
 const ratio=(a,b)=>a+b?100*a/(a+b):50;
 const r0=ratio(g,l),rsi=ratio(13*g+Math.max(0,chg),13*l+Math.max(0,-chg));
 const p=price>=.95*d.h&&price>e10&&e10>e21&&e10>fast&&e21>slow;
 return {e10,e21,r0,rsi,rv,ret:100*(price/d.c[0]-1),flags:[p,rv>=1.5,rsi>60&&rsi>r0]};
}
function pvmEconomics(h,a){
 const out={};
 if(h&&[2,3,6,7].every(i=>h[i])){
  const base=h[2][0]+h[3][0];
  if(base>0)out.e1=100*((h[6][0]+h[7][0])/base-1);
  out.e2=h[6][1]+h[7][1]-h[2][1]-h[3][1];
 }
 for(const i of [1,2]){
  const [x,y]=[i-1,i].map(j=>a.map(row=>row[j]));
  if(![x,y].every(z=>z.every(Number.isFinite)&&z[1]>=0&&z[1]<=100))continue;
  const cap=z=>z[2]+z[3]-z[4],net=z=>z[0]*(1-z[1]/100);
  const diff=cap(y)-cap(x);
  if(cap(x)>0&&diff>=.05*cap(x))out[i===1?'prior':'e3']=100*(net(y)-net(x))/diff;
 }
 return out;
}
function scanWeek(w,b){
 const rows=[];
 for(const x of b.all){
  const t=x.ticker;
  if(!x.timing&&!(x.stage===4&&w.exceptions.includes(t)))continue;
  const d=w.inputs[t];
  const row={t,name:x.name,theme:b.rows.filter(r=>r[4].some(c=>c[0]===t)&&[1,2].includes(b.reviews[r[1]]?.[0])).map(r=>r[1]).join(' / ')||x.theme,stage:x.stage};
  rows.push(row);
  if(!d)continue;
  Object.assign(row,pvmEconomics(d.q||b.history[t],d.a),{close:d.c.at(-1),high:d.h});
  if(!d.base){
   if((row.close??d.limit??Infinity)<.95*d.h)row.flags=[false,null,null];
   continue;
  }
  if(d.c.length!==14||d.vol.length!==11||d.days.length!==4||d.vol.at(-1)!==d.days.reduce((a,z)=>a+z,0))throw Error('Invalid PVM input '+t);
  const mean=d.vol.slice(0,10).reduce((a,z)=>a+z,0)/10;
  if(mean>0&&row.close>0)Object.assign(row,pvmSignal(d,row.close,d.vol[10]/mean),{peak:100*Math.max(...d.days)/d.vol[10]});
 }
 const top=rows.filter(x=>x.flags?.every(Boolean)).sort((a,b)=>b.ret-a.ret||a.t.localeCompare(b.t)).slice(0,10);
 top.forEach((x,i)=>x.rank=i+1);
 return {...w,rows,top:top.map(x=>x.t)};
}
const weekRelease={date:'2026-12-31',quarter:'2027Q4',version:'pvm-1',exceptions:['ZENTEC'],inputs:{"SEDEMAC":{"c":[3432.8,3229.8,3246.9,3035.2,3119.1,3105.3,3129.1,3074.7,3257.6,3344.4,3405.4,3638.1,3665.9,3754.7],"h":3806.8,"a":[[441.06,825.9,1573],[18.34,30.5,31.03],[1615,3034,4492],[956.34,643.5,724.4],[73.14,254.1,99.9]],"base":[3360.701535747247,3150.103385997339,82.38306370570119,30.728078329397672],"vol":[553679,413335,734776,199642,252557,438741,641637,287744,547265,594351,857554],"days":[130479,493371,144881,88823]},
"INDNIPPON":{"c":[1076.5],"h":1358.3,"a":[[521.3,733.5,1007],[21.75,20.06,23.81],[6233,7112,8213],[29.4,21.1,19],[1994,1693,1678]],"source":"https://stockanalysis.com/quote/nse/INDNIPPON/history/","limit":null,"ref":null},
"SONACOMS":{"c":[805,783.3,800,752.85,890.5,908.5,919,892.5,879,958.5,982.6,984.2,973.95,1034],"h":1013.4,"a":[[6823,7125,7935],[22.87,24.88,25.24],[28001,56447,61322],[4121,2022,4423],[3058,26293,12289]],"base":[921.1237889691192,855.1500947460316,19.308237228936633,7.778422977877504],"vol":[7221794,30769860,13401628,5451725,5928483,10744144,11011964,5488118,9284376,5158531,13411158],"days":[4006749,2067793,5605082,1731534]},
"UNOMINDA":{"c":[1111,1108,1108,1057,1082.5,1316.7,1388,1380,1354,1409,1436,1377,1335,1420],"h":1475.7,"a":[[10590,12554,15450],[22.41,21.89,20.56],[52650,61134,72605],[17063,24729,27401],[2684,2071,3607]],"base":[1328.1381900073704,1273.7627606406495,27.258223765365962,21.85188075200384],"vol":[1490141,2018672,10766542,6368091,4921257,2627647,5083854,2514755,3490156,2182774,4899147],"days":[1366821,1349586,1513725,669015]},
"MINDACORP":{"c":[667.35,636.3,649.85,600.65,632.45,708.25,736.15,749.3,711.55,707.3,723.8,829.4,815.9,816.2],"h":835.1,"a":[[3515,3728,4939],[26.8,27.4,22.88],[19806,22022,26585],[5352,16095,14715],[4578,881,1384]],"base":[741.4608762051251,708.188905150738,18.13105332360653,9.060701142527432],"vol":[1032565,1139854,3348622,973672,1204900,740375,997106,975669,11584822,1184876,1304555],"days":[175097,278435,594439,256584]},
"GREAVESCOT":{"c":[225.98,207.22,204.3,183.52,199.4,206.61,225.97,268.31,322.69,345.15,342.35,379.35,371.15,361.95],"h":399.7,"a":[[71,331.6,1311],[null,108.66,69.29],[16742,15853,15140],[807.5,812.4,3944],[4782,5463,6228]],"base":[306.5693495525317,265.06950026022633,13.133374942956095,4.131074475971963],"vol":[3554405,6320058,5840897,9427158,57103292,90501655,28207294,10744856,15218206,12224299,5659403],"days":[1767989,1255990,1508579,1126845]},
"TVSMOTOR":{"c":[4021,3866.8,4095.1,3980.2,4195.2,4479.6,4495,4590,4526.5,4375,4480,4350.3,4240,4328.1],"h":4636.1,"a":[[46150,56609,70928],[34.26,32.96,33.91],[75111,94423,107129],[260057,286087,327910],[25439,46390,44655]],"base":[4337.220033125244,4223.273955549541,64.34413995450281,59.36497951303121],"vol":[2319534,4350089,2618171,3487402,4261589,2395673,4628280,2607221,4359133,1943348,3466119],"days":[323188,642245,1794590,706096]},
"BAJAJ_AUTO":{"c":[10045,9778,10405,10072,10350,10910,10850,10765,10485,10027,10450,10351,10385,10840],"h":11270,"a":[[98204,115397,144431],[23.23,28.35,24.2],[289624,351888,402204],[17859,92551,226650],[63394,92012,108031]],"base":[10479.782794157227,10564.36783824427,132.33989740697578,145.17103030580526],"vol":[743084,1763919,1649343,1438430,1233025,1668458,2153412,1596530,1770912,802839,1648554],"days":[209970,319064,569798,549722]},
"M&M":{"c":[2860,2796.2,2920.9,2861.2,2840.3,3267.8,3333,3545,3450,3385,3480,3462,3442,3480.3],"h":3570,"a":[[222433,266461,340315],[23.21,26.24,26.06],[775093,890980,1094910],[1090029,1295212,1371686],[250778,418725,513404]],"base":[3344.081787428958,3266.139400333783,53.588331552509096,40.89640709463509],"vol":[8621841,6816069,17745369,12480396,10159420,9519662,9772235,6131707,7983554,4963868,5635539],"days":[1206599,1221857,1749806,1457277]},
"AEGISLOG":{"c":[1401.1,1388.9,1366.7,1247.2,1096.7,1173.3,1224.4,1184.8,1297.9,1399.5,1398.2,1468.6,1576.6,1660.6],"h":1593.5,"a":[[7877,9529,12866],[21.95,20.37,22.79],[44619,57215,87843],[26654,46060,41499],[15263,28076,44139]],"base":[1376.3999592646333,1298.6573718420996,47.51722887531902,23.126502103132943],"vol":[2227572,6344288,16680095,5042344,2050557,3016900,5450640,1928480,2357404,4505394,4333693],"days":[949856,808939,1752708,822190]},
"AEGISVOPAK":{"c":[290.75,284.8,276,242.7,220.95,264.75,285.93,290.33,284.47,301.3,312.2,312.35,318.9,311.75],"h":332.85,"a":[[2892,4311,4958],[28.49,15.28,15.88],[9972,14939,44185],[32729,40178,37309],[1056,7213,3024]],"base":[295.7208065211461,282.22246373112137,8.381375723767079,5.256090007037164],"vol":[3385995,3443127,2461466,5209386,1909365,1169170,3863971,3851308,2310516,7974469,3284405],"days":[1656301,442637,623912,561555]},
"PETRONET":{"c":[285.5,291.5,293,286.3,289.5,314.5,324.05,329.15,322.35,345,345,340.05,339.9,336.95],"h":353.4,"a":[[44745,47776,46996],[25.05,25.35,25.15],[174101,198775,222848],[30081,26566,23415],[17234,7811,18593]],"base":[326.5038330786415,311.584179706433,4.589184119957146,2.073009522555576],"vol":[9470649,8666761,19014651,22129782,9331528,7938929,15280654,13152334,11298132,7692821,13020384],"days":[1420017,1684173,6981707,2934487]},
"LINDEINDIA":{"c":[6247.5,5996,6184.5,5723.5,5651.5,6759.5,6850.5,6572,6983,6588.5,6402,6252,6126.5,5858],"h":7099,"a":[[5035,5506,6795],[25.01,25.86,25.16],[34684,38199,42665],[206.9,423.71,789.16],[9788,1454,1104]],"base":[6390.771243882585,6461.451116535651,109.34060668539087,135.42418950948263],"vol":[70126,58489,284865,118455,92109,324088,74138,99427,36285,68983,116756],"days":[25948,5311,65459,20038]},
"INOXINDIA":{"c":[2168.3,2056.9,1987.7,1863.8,1860.2,1927.4,1961.9,2120.7,2139.3,2310.2,2339,2675.4,2686.8,2658.8],"h":2783.9,"a":[[2346,2604,2999],[23.96,24.39,24.57],[6491,8737,11176],[161.46,432.49,810.4],[2515,2863,3129]],"base":[2310.7814111934813,2139.600604468732,65.68607886965285,17.87957924715656],"vol":[705796,400487,543638,392073,5031235,546927,864586,800440,5051252,1648014,673646],"days":[130094,103764,291037,148751]},
"ASTRAMICRO":{"c":[1624.5,1652.9,1625.2,1485,1514.7,1606.6,1703.5,1642.7,1666.9,1727.5,1784.4,1795.6,1892.5,1870.7],"h":1903.1,"a":[[1671,2346,2905],[23.86,24.65,26],[9662,10985,13146],[2376,4235,2877],[1263,883.39,2425]],"base":[1732.639889584855,1666.1622108187153,38.823686396506936,18.49987890679292],"vol":[1178224,1209216,938897,4097632,1324327,720339,1542544,2331535,1693913,4217404,2045045],"days":[568886,517985,697303,260871]},
"DATAPATTNS":{"c":[4251.3,4084.8,4072,3792.2,3800,3704,4268,4215,4336.9,4409.9,4693,5095,5225.6,5075],"h":5390,"a":[[2055,2611,3510],[24.98,24.9,25.35],[13242,15082,17360],[35,61.7,52.7],[6549,4529,4227]],"base":[4586.352596988535,4400.401545306581,132.80536559338756,62.084729053368655],"vol":[1215903,2791764,1796435,6992815,1195882,2633945,2866919,9062542,7318723,4777438,2682166],"days":[775771,581149,684475,640771]},
"TONBO":{"c":[1756.5],"h":2047,"a":[[992.44,1134,734.29],[27.51,26.7,27.27],[2301,4901,5532],[1054,880.51,1248],[1157,1019,386.32]],"source":"https://marketscreen.in/data/ohlcv/TONBO/adjusted/","limit":null,"ref":null},
"CENTUM":{"c":[4701.7,4076.7,4026.2,3826.7,3993,4203.2,4481.1,4374.5,3991.5,4184.8,4316.1,5264.5,5343.4,5095.5],"h":5472.2,"a":[[498.99,838.25,1272],[134.97,24.17,12.31],[1967,3943,3251],[2419,1873,1235],[481.21,677.64,379.12]],"base":[4555.680438533159,4235.615790534888,169.9283376117578,72.94327766176609],"vol":[261977,191678,296663,261730,328336,484897,210441,2242975,875843,556562,279427],"days":[63157,64182,90581,61507]},
"PARAS":{"c":[1276,1267.9,1298.9,1177.2,1249.7,1249.1,1293.3,1249.5,1302.6,1533.5,1530.6,1487.4,1577,1481.7],"h":1662,"a":[[380.06,831.11,1039],[25.77,26.45,23.98],[4433,6366,7252],[658.04,240.23,270.55],[29.82,344.72,253.51]],"base":[1420.1645121382924,1335.1054540379614,43.00018360613641,21.11175156806762],"vol":[2652191,6037202,2641687,1929005,1187703,2206405,6775450,11100379,5327905,10493632,2988441],"days":[709049,704486,892518,682388]},
"IDEAFORGE":{"c":[735,668.6,730.55,646.55,628.5,684.05,708.4,692.9,789.2,892.95,922.5,862.3,904.5,820.5],"h":950.9,"a":[[341.74,-820.51,-382.54],[25.87,null,null],[6606,6087,5990],[144.91,164.73,837.11],[3609,1816,1069]],"base":[816.6274100915077,780.9251304133877,28.47210455842777,17.9466766730591],"vol":[829652,1239405,2700041,1315024,794440,2089504,3317099,2587481,2269568,2456681,1737095],"days":[915612,308322,339323,173838]},
"CYIENT":{"c":[1104.6,1158.8,1194.5,1233,1134.9,1132,1104.9,1155.5,1156.9,1332.1,1438.4,1471.3,1474.2,1433.9],"h":1543,"a":[[10361,8761,6600],[23.48,25.91,28.16],[45569,57604,61633],[8091,5148,4640],[5664,12370,16679]],"base":[1299.5067298373754,1186.7856789818807,34.88797744370989,10.481335401479415],"vol":[21113120,4413785,1383090,1846801,1392621,1170060,7484696,3957856,2203318,2406091,5130218],"days":[2765785,1405346,626904,332183]},
"KAYNES":{"c":[3399,3264,3281,3187.9,3131,3263,3430,2910,2725,2747,2696.6,2624.9,2709,2311],"h":3707.2,"a":[[2291,3671,4722],[20.85,21.04,27.84],[24885,28442,47625],[3225,9030,9129],[15194,10467,7957]],"base":[2910.107155337737,3132.13946536431,54.0008307584418,93.44838922528784],"vol":[2359659,5253518,1608931,2194590,17323730,5034091,6356307,2806481,1946894,4180453,8229704],"days":[673089,1359067,4817003,1380545]},
"AMBER":{"c":[6500,6445,6668,6004.5,5865,6354,6772,6740.5,6769,6750,6804.5,6515,6342,6100],"h":7195,"a":[[3057,5429,6367],[27.11,32.12,32.69],[21162,23103,58016],[15389,20588,27016],[7977,10443,13270]],"base":[6606.829934443856,6777.491164371725,103.11669460640324,140.73096875051155],"vol":[542362,723120,715234,3868244,2684175,1011108,630141,1162798,596702,466845,489360],"days":[120195,96861,135047,137257]},
"BCCFUBA":{"c":[null],"h":328.8,"a":[[37.79,58.32,99.52],[null,28.5,28.16],[null,null,null],[null,null,null],[null,null,null]],"source":"https://stockanalysis.com/quote/bom/517246/history/","limit":232,"ref":"https://rupeezy.in/stocks/bcc-fuba-india-ltd","bom":"517246"},
"AEROFLEX":{"c":[521.35,520.5,525.8,451.3,536.4,504.5,507.4,473.05,484.65,505.5,469.4,501.15,531.1,499.4],"h":613.7,"a":[[560.27,679.63,736.85],[27.1,24.93,25.05],[2931,3424,4473],[1.21,5.84,88.94],[1057,267.5,696.5]],"base":[501.4630905517554,486.4942918796335,16.286805419035463,11.743076201684142],"vol":[11008545,43436863,18761486,7296774,4729963,5032877,4843163,3808621,3456787,20482841,4450306],"days":[1378803,874813,1300119,896571]},
"ASMTEC":{"c":[6852.35],"h":7748.8,"a":[[-25.06,399.11,877.83],[null,26.56,27.77],[1360,1651,3070],[824.13,862.58,1277],[836.52,245.71,958.56]],"source":"https://stockanalysis.com/quote/bom/526433/history/","limit":null,"ref":null,"bom":"526433"},
"MILLWORKS":{"c":[null],"h":1100,"a":[[26.84,77.05,491.31],[17.85,29.61,26.18],[23.3,241.18,824.82],[45.66,94.29,170.18],[0.38,6.18,13.52]],"source":"https://stockanalysis.com/quote/bom/544826/history/","limit":715.4,"ref":"https://www.plenitude.co.in/pages/millworks-share-price","bom":"544826"},
"UNIMECH":{"c":[1773,1734.8,1791.3,1560.1,1579.4,1809.4,1937.8,1782.2,1848.9,1902.7,1896.2,2006.9,2001.7,1935.9],"h":2126,"a":[[748.78,824.44,488.54],[24.01,18.04,20.92],[1086,6689,7374],[298.96,843.04,1267],[311.27,5133,5910]],"base":[1859.9698023440092,1701.8580769243674,51.296612706521884,22.65575631591751],"vol":[885936,1522299,891032,1235468,555766,481092,561287,708753,1098388,695815,440101],"days":[82175,75105,196930,85891]},
"MTARTECH":{"c":[7797,7781.5,7054.5,6460,6838,5720.5,6056.5,5614.5,5800.5,7019,7118.5,7177.5,7366.5,7188],"h":8186.5,"a":[[895.39,885.99,1362],[23.17,26.11,25.46],[6763,7289,8226],[1909,1936,4511],[306.73,22.89,2185]],"base":[6816.997555471921,6700.694445767472,236.72880197820993,173.02766234786432],"vol":[797691,1086649,1715618,1311253,657144,792034,3487795,1002749,923617,568517,682665],"days":[99582,99413,391793,91877]},
"HAPPYFORGE":{"c":[2003.7,1922.6,1866,1762,1748.2,1863.7,1955.8,1801.4,1794.7,1911.7,1862.6,1849.8,1789.6,1734.3],"h":2107,"a":[[3231,3300,3823],[25.09,25.62,24.96],[16125,18495,21281],[1433,2280,3296],[1217,1400,4056]],"base":[1856.018690848369,1838.6707938205052,34.40204138345907,35.594102112558424],"vol":[269713,418268,676411,1545126,3670762,579471,941688,959347,764088,696014,756981],"days":[87340,80519,141081,448041]},
"CRAFTSMAN":{"c":[10266,10183,10960,10488,10271,10575,11077,11723,12005,12164,13606,13348,13258,14001],"h":13830,"a":[[6047,4878,7968],[24.14,25.51,28.13],[17517,28567,32641],[17574,23596,36235],[727.4,1204,1582]],"base":[12211.257992384437,11354.140211327252,292.3353700990139,121.39892841324999],"vol":[181416,400204,157743,129973,163216,214339,187174,77294,213074,120703,218443],"days":[17310,22904,137722,40507]},
"BHARATFORG":{"c":[1875,1816.9,1835,1711.2,1720,1738.8,1750.5,1750,1771,1804,1902,1914.4,1840.9,1829.4],"h":2049,"a":[[17249,18485,19473],[36.75,37.27,34.66],[71653,92206,95568],[79475,67072,73086],[27017,20984,23855]],"base":[1839.5838368581287,1865.4601955878566,23.841230536374304,25.440597051991585],"vol":[3383581,5105128,7992408,5221761,5458720,4183247,6557228,16543241,3947785,2655930,6436825],"days":[1124558,753087,3942728,616452]},
"PTCIL":{"c":[22025,24535,24680,23455,23945,24415,24365,24120,25460,27625,24950,26570,25465,25670],"h":27890,"a":[[573.25,548.01,930.83],[22.04,22.05,20],[6456,13867,15071],[1819,608.34,2613],[1879,3923,2037]],"base":[25061.821428833344,23541.86902032635,603.871430252685,405.8492856608658],"vol":[139393,64604,47038,69358,73949,97089,129810,300568,128451,98714,98213],"days":[12698,10392,60295,14828]},
"INVPRECQ":{"c":[1374.8],"h":1594.25,"a":[[174.94,143.89,223.75],[32.1,27.69,30.43],[null,null,null],[null,null,null],[null,null,null]],"source":"https://stockanalysis.com/quote/bom/504786/history/","limit":null,"ref":null,"bom":"504786"},
"SANSERA":{"c":[4276.6,4124.7,4120.7,3978,4111.6,4414.3,4708.4,4798.4,4742.2,5100.1,5404.1,5263.6,5393.2,5486.9],"h":5500,"a":[[3309,3410,4273],[26.82,25.72,24.36],[13633,27676,31075],[8907,4056,5901],[602.38,4266,3956]],"base":[4901.555577126506,4432.4410048637,133.4234539305796,42.66648655366753],"vol":[891082,641719,734274,1290679,676447,469506,946305,825207,1466137,697711,1832614],"days":[74789,74619,1385387,297819]},
"PACEDIGITK":{"c":[167.35,165.13,162.52,138.25,139.65,161.58,157.65,165.36,168.22,164.25,164.37,170.47,168.48,155.57],"h":182,"a":[[3975,4819,4663],[25.06,27.3,28.46],[5672,12090,22522],[4937,1615,9810],[957.49,783.54,3149]],"base":[164.91325338806257,167.33662979053062,3.2472727932866223,3.346833092886783],"vol":[3292462,2951856,11618917,1834253,19279673,4263303,1650443,4074998,6997578,3789331,2401931],"days":[916334,252230,533875,699492]},
"KABRAEXTRU":{"c":[765.3,795.9,808.75,678.85,695.15,755.1,704.85,720.2,712.3,813.55,797.2,775.65,773.65,756.5],"h":888.7,"a":[[453.43,359.97,4.08],[23.75,19.11,null],[4519,4624,4415],[855.68,1284,1452],[838.36,636.92,280.01]],"base":[750.1454930117974,674.2600636524629,25.687812768001493,14.846959925415616],"vol":[457893,197552,184678,125531,123180,158025,207070,231727,146091,167346,69195],"days":[24455,10698,24255,9787]},
"HARSHA":{"c":[474.5,441.95,445.45,404.45,414.15,460.95,461,442.6,425.75,429,429.15,445.8,509.8,528.65],"h":520,"a":[[1326,1347,1950],[26.08,34.18,27.9],[11753,12541,14017],[1767,2005,3722],[2929,3349,2897]],"base":[450.7797982335895,440.3765932385226,11.854642279515096,6.223322336638669],"vol":[290206,244730,802763,229616,344420,306730,174311,156477,337317,22931243,9079482],"days":[7412090,755950,460965,450477]},
"NRBBEARING":{"c":[542.6,524.95,490.2,439.2,447.75,445.7,426.05,427.45,436.7,478.2,502.8,531.55,512.95,525.65],"h":559.9,"a":[[1362,1542,1775],[23.54,27.36,25.01],[8760,9365,9830],[1784,1872,1539],[793,881.4,666.5]],"base":[484.43099453301335,465.6836751529489,12.307672112788909,7.781970612734392],"vol":[1923810,908671,2482266,1083498,813189,887501,3739809,2036597,1630576,878636,1324513],"days":[515297,254235,287361,267620]},
"ROLEXRINGS":{"c":[196.36,169.14,173.14,155.03,162.54,212.16,213.34,193.81,188.9,185.41,199.39,204.11,189.25,189.97],"h":220,"a":[[2303,2006,1935],[25.59,16.22,25.85],[8982,10721,12136],[180.65,141.48,null],[1363,3290,3674]],"base":[190.92048810886587,181.5483155960784,5.911729433405666,4.993790570300839],"vol":[5382568,7192863,32342850,12724380,5566197,4596480,7517247,13045983,12046533,6239155,7568307],"days":[1723565,1462397,2371549,2010796]},
"ZENTEC":{"c":[1576.1,1528.8,1655.6,1493.8,1588.4,1720.3,1743.7,1680.9,1793.2,1934.4,1993.9,1860.1,1895.8,1827.8],"h":2124,"a":[[1733,3606,2229],[30.43,26.29,26.54],[4663,17359,19491],[60.34,777.04,185.17],[367.09,8394,7125]],"base":[1814.9847728693876,1758.7916960204855,48.55771306363773,36.33440771013526],"vol":[953678,815277,6577822,981388,767028,1468037,3950658,9642589,1659444,2683863,1068421],"days":[209123,208984,350285,300029],"q":[null,null,[174,64],[178,65],null,null,[142,38],[345,131]]}}};
async function weeklyArchive(db,history){
 const w=weekRelease;
 const read=async()=> (await db.prepare('SELECT week,snapshot FROM dv_pvm_week WHERE week<=? ORDER BY week DESC').bind(w.date).all()).results;
 let rows;
 try{rows=await read()}catch(e){
  if(!/no such table/i.test(String(e)+String(e.cause)))throw e;
  await db.prepare('CREATE TABLE IF NOT EXISTS dv_pvm_week(week TEXT PRIMARY KEY,quarter TEXT NOT NULL,version TEXT NOT NULL,snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),saved_at TEXT DEFAULT CURRENT_TIMESTAMP)').run();
  rows=await read();
 }
 if(!rows.some(r=>r.week===w.date)){
  const result=scanWeek(w,history.find(b=>b.id===w.quarter));
  await db.prepare('INSERT OR IGNORE INTO dv_pvm_week(week,quarter,version,snapshot) VALUES (?,?,?,?)').bind(w.date,w.quarter,w.version,JSON.stringify(result)).run();
  rows=await read();
 }
 if(!rows.some(r=>r.week===w.date))throw Error('Weekly snapshot missing');
 return rows.map(r=>JSON.parse(r.snapshot));
}

// Add IT to the research views only. Keep frozen D1 rankings and weekly inputs intact.
const itResearch={
 "data": [
  [
   "AI GPU Cloud Infrastructure",
   "GPU cloud",
   "4",
   "On-demand computing for AI training and inference",
   "E2E revenue rose 411% YoY in Q2 FY27. Installed capacity alone cannot establish returns.",
   "Track billed hours and cash returns after hardware replacement.",
   "14",
   [
    [
     "E2E",
     "E2E Networks",
     "GPU cloud",
     "Rents accelerated computing capacity.",
     "Check revenue per GPU and renewal pricing. Standalone results.",
     "g"
    ],
    [
     "ESDS",
     "ESDS Software Solution",
     "Cloud operator",
     "Sells managed cloud services.",
     "Sydney GPU service began 1 Jan 2027, after the earnings window. Only five quarters available.",
     "ee"
    ],
    [
     "YOTTA",
     "Yotta Data Services",
     "Private",
     "Provides data centres and GPU services.",
     "Compare contract duration with hardware replacement cycles.",
     "yo"
    ],
    [
     "NXTGEN",
     "NxtGen",
     "Private",
     "Provides enterprise cloud computing.",
     "IndiaAI provider. Verify billed usage and contract economics.",
     "ney"
    ]
   ]
  ],
  [
   "Alternative Investment Fund Technology & Administration",
   "AIF administration",
   "4",
   "Fund accounting, investor records and reporting",
   "CAMS Alternatives grew revenue 22% YoY with 54 new mandates in Q2 FY27.",
   "Track administration revenue per active fund.",
   "20",
   [
    [
     "KFINTECH",
     "KFin Technologies",
     "Fund services",
     "Runs investor administration platforms.",
     "Check conversion of new AIF mandates into recurring fees.",
     "k"
    ],
    [
     "CAMS",
     "CAMS",
     "Fund services",
     "Processes investment records for fund managers.",
     "Monitor alternatives separately from mutual fund servicing.",
     "cam"
    ],
    [
     "ORBIS",
     "Orbis Financial",
     "Private",
     "Provides fund administration and custody.",
     "AIF accounting is part of a wider securities services business.",
     "orb"
    ]
   ]
  ],
  [
   "AI-enabled Healthcare Revenue Cycle Management",
   "Healthcare RCM",
   "3",
   "Eligibility, claims, billing and collections",
   "Firstsource is adding voice automation to patient access. IKS growth includes TruBridge.",
   "Check denial rates, collections and organic profit per employee.",
   "18",
   [
    [
     "IKS",
     "IKS Health",
     "Provider workflows",
     "Provides healthcare administration technology.",
     "Separate TruBridge acquisition effects from organic adoption.",
     "ik"
    ],
    [
     "FSL",
     "Firstsource Solutions",
     "Revenue cycle services",
     "Manages patient access and billing.",
     "Track voice AI deployment and cost per claim.",
     "fs"
    ],
    [
     "SAGILITY",
     "Sagility India",
     "Adjacent exposure",
     "Serves healthcare payers and providers.",
     "Provider services are a minority of sales. AI revenue remains unverified.",
     "sg"
    ]
   ]
  ],
  [
   "Enterprise AI & Decision Intelligence",
   "Enterprise AI",
   "3",
   "Predictive models in enterprise workflows",
   "Fractal reported 19.8% revenue growth and 10.3% at constant currency in Q2 FY27.",
   "Check paid production deployments and repeat revenue beyond pilots.",
   "16",
   [
    [
     "FRACTAL",
     "Fractal Analytics",
     "Decision intelligence",
     "Builds enterprise AI applications.",
     "Track recurring platform sales and client expansion.",
     "f"
    ],
    [
     "PERSISTENT",
     "Persistent Systems",
     "AI engineering",
     "Integrates cloud and AI into enterprise systems.",
     "Look for reusable software and operating leverage.",
     "pers"
    ],
    [
     "COFORGE",
     "Coforge",
     "AI implementation",
     "Builds governed AI platforms.",
     "Separate deployment wins from acquisition effects.",
     "co"
    ]
   ]
  ],
  [
   "Software-Defined Vehicle Engineering",
   "Vehicle software",
   "3",
   "Embedded software and safety-critical validation",
   "KPIT won $213m in engagements in Q2 FY27 while constant-currency revenue grew 0.2% YoY.",
   "Track production launches and conversion of contracts into revenue.",
   "17",
   [
    [
     "KPITTECH",
     "KPIT Technologies",
     "Mobility engineering",
     "Integrates vehicle software.",
     "Monitor order conversion and constant-currency sales.",
     "kp"
    ],
    [
     "TATAELXSI",
     "Tata Elxsi",
     "Validation systems",
     "Offers embedded engineering and product design.",
     "AVENIR supports vehicle software development and testing. Standalone results.",
     "ved"
    ],
    [
     "TATATECH",
     "Tata Technologies",
     "Automotive engineering",
     "Provides vehicle product development.",
     "Track deployments of safety-critical embedded software.",
     "te"
    ]
   ]
  ]
 ],
 "urls": {
  "g": "https://e2e-mainsite-ui.objectstore.e2enetworks.net/Company-Information/press-release/2026/Press_Release_16-10-2026.pdf#page=2",
  "ee": "https://nsearchives.nseindia.in/corporate/ESDS_01012027084657_ESDS_Commencement_Commercial_Operations_BSE_NSE.pdf#page=1",
  "yo": "https://www.crisilratings.com/mnt/winshare/Ratings/RatingList/RatingDocs/YottaAICloudAndDataCentresPrivateLimited_July%2029_%202026_RR_400745.html",
  "ney": "https://www.compute.indiaai.gov.in/login",
  "k": "https://nsearchives.nseindia.in/corporate/KFINTECHNSE_26102026203237_Intimation.pdf#page=8",
  "cam": "https://digital.camsonline.com/cams/documents/analyst_meet/CAMS%20Earnings%20Presentation%20Q2%20FY%2727_opt.pdf#page=7",
  "orb": "https://orbisfinancial.in/fund-accounting/",
  "ik": "https://nsearchives.nseindia.com/corporate/IKS2006_05112026221504_20261105PressReleaseSEUpload.pdf#page=2",
  "fs": "https://www.firstsource.com/newsroom/press-releases/firstsource-and-prosper-ai-partner-to-enhance-healthcare-rcm-with-voice-ai",
  "sg": "https://nsearchives.nseindia.in/corporate/SAGILITY_22102026182936_IntimationInvestorPresentationsigned.pdf#page=5",
  "f": "https://fractal.ai/docs/Investor-Relations/Financial-Statements-and-Annual-Reports/2027/Q2/Fractal-Financial-Handbook-Q2-27.pdf#page=2",
  "pers": "https://www.persistent.com/wp-content/uploads/2026/12/160-FS-Consolidated-Financial-Data-for-quarter-and-half-year-ended-15-Oct-2026.pdf#page=23",
  "co": "https://investors.coforge.com/hubfs/Coforge-Limited-Earnings-Call-Transcript-Q2FY27-October-23-2026.pdf#page=7",
  "kp": "https://www.kpit.com/investor-overview/",
  "ved": "https://www.tataelxsi.com/platforms/tata-elxsi-avenir-sdv-product-suite",
  "te": "https://ttlwebassets.tatatechnologies.com/app/uploads/2024/01/Press-Release-TTL-and-WITTENSTEIN-High-Integrity-Systems-announce-strategic-partnership-to-advance-SDV-development.pdf#page=2"
 },
 "history": {
  "E2E": [
   [
    42,
    25
   ],
   [
    33,
    13
   ],
   [
    36,
    11
   ],
   [
    44,
    18
   ],
   [
    70,
    40
   ],
   [
    96,
    58
   ],
   [
    157,
    118
   ],
   [
    224,
    171
   ]
  ],
  "ESDS": [
   null,
   null,
   [
    125,
    52
   ],
   [
    94,
    49
   ],
   null,
   [
    168,
    103
   ],
   [
    134,
    56
   ],
   [
    138,
    58
   ]
  ],
  "KFINTECH": [
   [
    290,
    131
   ],
   [
    283,
    122
   ],
   [
    274,
    114
   ],
   [
    309,
    136
   ],
   [
    371,
    152
   ],
   [
    347,
    128
   ],
   [
    357,
    122
   ],
   [
    402,
    161
   ]
  ],
  "CAMS": [
   [
    370,
    173
   ],
   [
    356,
    159
   ],
   [
    354,
    154
   ],
   [
    377,
    168
   ],
   [
    390,
    179
   ],
   [
    395,
    183
   ],
   [
    395,
    182
   ],
   [
    414,
    190
   ]
  ],
  "IKS": [
   [
    657,
    181
   ],
   [
    724,
    226
   ],
   [
    740,
    238
   ],
   [
    781,
    270
   ],
   [
    815,
    279
   ],
   [
    858,
    295
   ],
   [
    894,
    290
   ],
   [
    1592,
    442
   ]
  ],
  "FSL": [
   [
    2102,
    318
   ],
   [
    2161,
    333
   ],
   [
    2218,
    347
   ],
   [
    2312,
    376
   ],
   [
    2443,
    403
   ],
   [
    2583,
    430
   ],
   [
    2725,
    451
   ],
   [
    2826,
    471
   ]
  ],
  "SAGILITY": [
   [
    1453,
    392
   ],
   [
    1568,
    373
   ],
   [
    1539,
    346
   ],
   [
    1658,
    415
   ],
   [
    1971,
    511
   ],
   [
    2024,
    485
   ],
   [
    1963,
    438
   ],
   [
    2032,
    512
   ]
  ],
  "FRACTAL": [
   [
    707,
    86
   ],
   [
    758,
    122
   ],
   [
    760,
    80
   ],
   [
    798,
    75
   ],
   [
    854,
    110
   ],
   [
    886,
    173
   ],
   [
    912,
    120
   ],
   [
    956,
    127
   ]
  ],
  "PERSISTENT": [
   [
    3062,
    538
   ],
   [
    3242,
    584
   ],
   [
    3334,
    612
   ],
   [
    3581,
    683
   ],
   [
    3778,
    733
   ],
   [
    4056,
    768
   ],
   [
    4303,
    697
   ],
   [
    4664,
    633
   ]
  ],
  "COFORGE": [
   [
    3258,
    435
   ],
   [
    3422,
    527
   ],
   [
    3704,
    577
   ],
   [
    4016,
    759
   ],
   [
    4232,
    723
   ],
   [
    4450,
    876
   ],
   [
    5528,
    1058
   ],
   [
    6171,
    1223
   ]
  ],
  "KPITTECH": [
   [
    1478,
    306
   ],
   [
    1528,
    323
   ],
   [
    1539,
    295
   ],
   [
    1588,
    298
   ],
   [
    1617,
    311
   ],
   [
    1711,
    317
   ],
   [
    1675,
    257
   ],
   [
    1691,
    267
   ]
  ],
  "TATAELXSI": [
   [
    939,
    247
   ],
   [
    908,
    208
   ],
   [
    892,
    187
   ],
   [
    918,
    193
   ],
   [
    953,
    222
   ],
   [
    994,
    245
   ],
   [
    1021,
    216
   ],
   [
    1056,
    231
   ]
  ],
  "TATATECH": [
   [
    1317,
    234
   ],
   [
    1286,
    233
   ],
   [
    1244,
    200
   ],
   [
    1323,
    208
   ],
   [
    1366,
    193
   ],
   [
    1572,
    252
   ],
   [
    1665,
    267
   ],
   [
    1699,
    273
   ]
  ]
 }
};
function withIT(b){
 if(b.id!=='2027Q4'||b.rows.some(r=>r[0]===3))return b;
 const rows=[],reviews={},proof={},codes={},sources=b.sources.slice();
 for(const [title,short,stage,desc,why,watch,porter,companies] of itResearch.data){
  if(typeof title!=='string'||!Array.isArray(companies))throw Error('Invalid IT theme');
  const key=title.startsWith('AI-enabled')?'fs':title.startsWith('Alternative')?'cam':companies[0][5];
  reviews[title]=[Number(stage)-1,short,why,watch,itResearch.urls[key]];
  const members=companies.map(([t,name,model,business,role,k])=>{
   const url=itResearch.urls[k];
   codes[t]=t;
   proof[t]=[model==='Private'?'Private participant':model==='Adjacent exposure'?'Adjacent':'Confirmed',role,url];
   return [t,name,model,business,role,String(sources.push(url)-1)];
  });
  rows.push([3,title,desc,watch,members,porter]);
 }
 const it=analyse({rows,reviews,codes,history:itResearch.history});
 const itCompanies=it.all.map(x=>({...x,i:b.rows.length+x.i,privateCompany:!it.history[x.ticker]}));
 return {...b,rows:b.rows.concat(rows),sources,itCompanies,
  reviews:{...b.reviews,...reviews},history:{...b.history,...it.history},
  earnings:{...b.earnings,...it.earnings},codes:{...b.codes,...codes},proof:{...b.proof,...proof}};
}

// Healthcare research snapshot, independent of archived Top 10 and weekly positions.
const healthcare=[
 {
  "meta": [
   "US generics · Complex launches",
   "US generics",
   "4",
   "Senores commercialised three additional strengths in Q2 FY27. Check exclusivity and the number of competing launches.",
   "ANDA filings tie each ingredient to a qualified source. A supply change can delay launches.",
   "Verify new launch gross profit after US price erosion.",
   "GAGGGG",
   "43232",
   "Regulatory files protect entry, but concentrated buyers can switch generic suppliers."
  ],
  "pulse": [
   30,
   31,
   25
  ],
  "score": 29.3,
  "up": 7,
  "n": 14,
  "hits": 1,
  "doc": "https://ambit.co/public/Senores%20Pharmaceuticals%20Limited%20-%20Draft%20Red%20Herring%20Prospectus.pdf#page=21",
  "src": "https://senorespharma.com/wp-content/uploads/2026/10/Investor-Presentation-for-Q2-and-H1FY27.pdf#page=5",
  "co": [
   {
    "t": "SENORES",
    "name": "Senores Pharmaceuticals",
    "role": "US regulated formulations",
    "h": [
     [
      103,
      26
     ],
     [
      114,
      19
     ],
     [
      138,
      34
     ],
     [
      162,
      50
     ],
     [
      171,
      50
     ],
     [
      175,
      47
     ],
     [
      180,
      54
     ],
     [
      192,
      58
     ]
    ],
    "url": "https://www.screener.in/company/SENORES/consolidated/",
    "rank": 1
   },
   {
    "t": "APLLTD",
    "name": "Alembic Pharmaceuticals",
    "role": "US generic launches",
    "h": [
     [
      1693,
      260
     ],
     [
      1770,
      271
     ],
     [
      1711,
      281
     ],
     [
      1910,
      316
     ],
     [
      1876,
      292
     ],
     [
      1848,
      228
     ],
     [
      2150,
      332
     ],
     [
      2603,
      562
     ]
    ],
    "url": "https://www.screener.in/company/APLLTD/consolidated/",
    "rank": 7
   },
   {
    "t": "SUNPHARMA",
    "name": "Sun Pharmaceutical Industries",
    "role": "Specialty and generic portfolio",
    "h": [
     [
      13675,
      4009
     ],
     [
      12959,
      3716
     ],
     [
      13851,
      4302
     ],
     [
      14478,
      4527
     ],
     [
      15521,
      4948
     ],
     [
      14612,
      3954
     ],
     [
      15300,
      4418
     ],
     [
      16199,
      4744
     ]
    ],
    "url": "https://www.screener.in/company/SUNPHARMA/consolidated/",
    "rank": 10
   },
   {
    "t": "RUBICON",
    "name": "Rubicon Research",
    "role": "Formulation development",
    "h": [
     [
      313,
      70
     ],
     [
      358,
      72
     ],
     [
      352,
      79
     ],
     [
      412,
      94
     ],
     [
      476,
      108
     ],
     [
      514,
      119
     ],
     [
      534,
      129
     ],
     [
      576,
      144
     ]
    ],
    "url": "https://www.screener.in/company/RUBICON/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "AUROPHARMA",
    1913.2,
    -0.49,
    -0.79,
    0.61,
    759136,
    1247104
   ],
   [
    "ZYDUSLIFE",
    1303,
    0.54,
    -0.55,
    0.66,
    804888,
    1227251
   ],
   [
    "DRREDDY",
    1313.8,
    -0.08,
    -1.18,
    0.36,
    1038240,
    2847107
   ],
   [
    "GLENMARK",
    3374.7,
    0.4,
    2.49,
    0.38,
    413153,
    1083285
   ],
   [
    "LUPIN",
    2111.2,
    -0.14,
    -0.55,
    0.57,
    515892,
    911486
   ],
   [
    "SUNPHARMA",
    2139,
    0.14,
    0.4,
    0.5,
    1401605,
    2822240
   ],
   [
    "CAPLIPOINT",
    1994.2,
    -0.82,
    1.54,
    0.31,
    25646,
    82524
   ],
   [
    "NATCOPHARM",
    881,
    1.02,
    2.06,
    0.42,
    380898,
    906674
   ],
   [
    "MARKSANS",
    273,
    0.37,
    -3.41,
    0.58,
    478627,
    823234
   ],
   [
    "APLLTD",
    1182.3,
    3.48,
    0.54,
    0.7,
    387873,
    558006
   ],
   [
    "SENORES",
    1260,
    7.64,
    10.87,
    3.31,
    453133,
    136842
   ],
   [
    "RUBICON",
    2146,
    0.82,
    2.25,
    0.42,
    102271,
    245853
   ],
   [
    "UNICHEMLAB",
    495,
    0.79,
    -3.97,
    0.02,
    31556,
    1524770
   ],
   [
    "WOCKPHARMA",
    2222,
    -0.98,
    -2.75,
    0.35,
    396606,
    1146097
   ]
  ]
 },
 {
  "meta": [
   "Pharma CDMO · Custom synthesis",
   "Pharma CDMO",
   "3",
   "Custom synthesis contributed 62% of Divi’s standalone H1 FY27 sales. Q2 capitalisation reached ₹772 crore.",
   "Sai Life Sciences describes the continued importance of small molecules. Production demand depends on each client’s clinical progress.",
   "Watch qualification-to-production conversion and returns on new plants.",
   "GAGGGG",
   "44243",
   "Process transfers and validation slow switching. Sponsors retain bargaining power."
  ],
  "pulse": [
   19,
   26,
   22
  ],
  "score": 21.7,
  "up": 6,
  "n": 14,
  "hits": 1,
  "doc": "https://www.bseindia.com/corporates/download/320163/Sai%20Life%20Sciences%20Ltd%20-%20DRHP%20dated%2029.07.24_20240730131216.pdf#page=21",
  "src": "https://www.divislabs.com/wp-content/uploads/2026/11/Transcript-of-Q2FY27-Earnings-Conference-Call-held-on-07.11.2026.pdf#page=6",
  "co": [
   {
    "t": "PPLPHARMA",
    "name": "Piramal Pharma",
    "role": "Contract development and manufacturing",
    "h": [
     [
      2204.22,
      337.74
     ],
     [
      2754.07,
      560.99
     ],
     [
      1933.71,
      106.7
     ],
     [
      2043.72,
      158.69
     ],
     [
      2139.87,
      195.73
     ],
     [
      2751.77,
      460.51
     ],
     [
      2269.92,
      195.2
     ],
     [
      2617.06,
      348.74
     ]
    ],
    "url": "https://www.screener.in/company/PPLPHARMA/consolidated/",
    "rank": 5
   },
   {
    "t": "CONCORDBIO",
    "name": "Concord Biotech",
    "role": "Fermentation and CDMO",
    "h": [
     [
      244,
      98
     ],
     [
      430,
      189
     ],
     [
      204,
      61
     ],
     [
      247,
      88
     ],
     [
      278,
      98
     ],
     [
      326,
      118
     ],
     [
      257,
      82
     ],
     [
      309,
      104
     ]
    ],
    "url": "https://www.screener.in/company/CONCORDBIO/consolidated/",
    "rank": 6
   },
   {
    "t": "DIVISLAB",
    "name": "Divi's Laboratories",
    "role": "Custom synthesis",
    "h": [
     [
      2319,
      743
     ],
     [
      2585,
      886
     ],
     [
      2410,
      729
     ],
     [
      2715,
      888
     ],
     [
      2604,
      890
     ],
     [
      2831,
      934
     ],
     [
      3080,
      1255
     ],
     [
      3676,
      1566
     ]
    ],
    "url": "https://www.screener.in/company/DIVISLAB/consolidated/",
    "rank": 0
   },
   {
    "t": "SAILIFE",
    "name": "Sai Life Sciences",
    "role": "Discovery to commercial manufacturing",
    "h": [
     [
      440,
      120
     ],
     [
      580,
      158
     ],
     [
      496,
      121
     ],
     [
      537,
      146
     ],
     [
      556,
      188
     ],
     [
      602,
      177
     ],
     [
      554,
      148
     ],
     [
      659,
      186
     ]
    ],
    "url": "https://www.screener.in/company/SAILIFE/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "DIVISLAB",
    13097,
    0.13,
    1.3,
    0.38,
    229572,
    606379
   ],
   [
    "NEULANDLAB",
    23350,
    1.3,
    -1.37,
    0.32,
    13504,
    42524
   ],
   [
    "SAILIFE",
    2120,
    -3.03,
    -5.8,
    0.54,
    502133,
    921890
   ],
   [
    "ANTHEM",
    1038.4,
    -2.36,
    -2.79,
    0.46,
    532787,
    1154111
   ],
   [
    "BLUEJET",
    492.8,
    2.92,
    2.02,
    0.34,
    164632,
    485958
   ],
   [
    "GLAND",
    3369.2,
    -0.23,
    0.21,
    0.57,
    180214,
    314461
   ],
   [
    "CONCORDBIO",
    571,
    4.48,
    1.44,
    0.92,
    310358,
    336471
   ],
   [
    "PPLPHARMA",
    275.55,
    1.9,
    1.6,
    1.24,
    4918306,
    3962356
   ],
   [
    "ONESOURCE",
    1386,
    0.57,
    4.58,
    0.21,
    80721,
    381239
   ],
   [
    "AKUMS",
    888.55,
    -2.02,
    -7.52,
    0.24,
    110262,
    462755
   ],
   [
    "HIKAL",
    233.5,
    3.4,
    -0.91,
    0.07,
    175252,
    2485577
   ],
   [
    "WINDLAS",
    900.3,
    0.26,
    -2.6,
    0.29,
    9859,
    33603
   ],
   [
    "AARTIPHARM",
    1176.9,
    0.7,
    -3.18,
    0.53,
    279922,
    526943
   ],
   [
    "COHANCE",
    590.05,
    -1.29,
    -1.85,
    0.11,
    285789,
    2623940
   ]
  ]
 },
 {
  "meta": [
   "Hospitals · Specialty capacity",
   "Hospitals",
   "4",
   "KIMS operational beds rose from 4,560 to 5,605 YoY in Q2 FY27. New beds need patients and specialist teams.",
   "KIMS flagged hospital occupancy certificates in an earlier filing. Verify current permits for each expansion.",
   "Track occupied beds, payer mix and profit per mature bed.",
   "GAAAGG",
   "42343",
   "Site permits and referral networks take time. Scarce clinicians and insurers influence pricing."
  ],
  "pulse": [
   20,
   19,
   15
  ],
  "score": 18.7,
  "up": 6,
  "n": 12,
  "hits": 0,
  "doc": "https://www.axiscapital.co.in/contents/20180404173933_krishna_institute_of_medical_sciences_limited__drhp.pdf#page=19",
  "src": "https://nsearchives.nseindia.in/corporate/KIMS_04112026200444_Investorpresentationfinal.pdf#page=20",
  "co": [
   {
    "t": "APOLLOHOSP",
    "name": "Apollo Hospitals Enterprise",
    "role": "Integrated hospital network",
    "h": [
     [
      5527,
      762
     ],
     [
      5592,
      770
     ],
     [
      5842,
      852
     ],
     [
      6189,
      924
     ],
     [
      6477,
      965
     ],
     [
      6606,
      1011
     ],
     [
      6932,
      1077
     ],
     [
      7615,
      1191
     ]
    ],
    "url": "https://www.screener.in/company/APOLLOHOSP/consolidated/",
    "rank": 0
   },
   {
    "t": "FORTIS",
    "name": "Fortis Healthcare",
    "role": "Multi-specialty hospitals",
    "h": [
     [
      1928,
      375
     ],
     [
      2007,
      435
     ],
     [
      2167,
      491
     ],
     [
      2331,
      556
     ],
     [
      2265,
      506
     ],
     [
      2365,
      532
     ],
     [
      2545,
      537
     ],
     [
      2735,
      623
     ]
    ],
    "url": "https://www.screener.in/company/FORTIS/consolidated/",
    "rank": 0
   },
   {
    "t": "KIMS",
    "name": "Krishna Institute of Medical Sciences",
    "role": "Regional hospital expansion",
    "h": [
     [
      772,
      187
     ],
     [
      797,
      198
     ],
     [
      872,
      193
     ],
     [
      961,
      204
     ],
     [
      998,
      199
     ],
     [
      1075,
      206
     ],
     [
      1180,
      223
     ],
     [
      1344,
      260
     ]
    ],
    "url": "https://www.screener.in/company/KIMS/consolidated/",
    "rank": 0
   },
   {
    "t": "MAXHEALTH",
    "name": "Max Healthcare Institute",
    "role": "Hospital network",
    "h": [
     [
      697,
      236
     ],
     [
      659,
      175
     ],
     [
      694,
      188
     ],
     [
      737,
      214
     ],
     [
      711,
      204
     ],
     [
      733,
      215
     ],
     [
      783,
      182
     ],
     [
      842,
      230
     ]
    ],
    "url": "https://www.screener.in/company/MAXHEALTH/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "APOLLOHOSP",
    9628.5,
    0.11,
    1.81,
    0.24,
    67891,
    287688
   ],
   [
    "FORTIS",
    913.2,
    0.32,
    0.62,
    0.18,
    362829,
    2023918
   ],
   [
    "MAXHEALTH",
    1100,
    -1.42,
    0.44,
    0.23,
    412218,
    1800572
   ],
   [
    "MEDANTA",
    1585,
    -0.96,
    1.36,
    0.4,
    160001,
    396165
   ],
   [
    "KIMS",
    780,
    -1.53,
    4.5,
    0.95,
    323738,
    339531
   ],
   [
    "NH",
    1965,
    -1.93,
    -0.11,
    0.45,
    152669,
    336629
   ],
   [
    "YATHARTH",
    1065,
    0.24,
    -1.12,
    0.38,
    74087,
    196877
   ],
   [
    "ASTERDM",
    844.9,
    -1.49,
    -3.45,
    0.16,
    236105,
    1465966
   ],
   [
    "HCG",
    620.1,
    -1.32,
    -5.55,
    0.68,
    74683,
    109723
   ],
   [
    "JLHL",
    311,
    -1.11,
    -0.02,
    0.3,
    51230,
    169250
   ],
   [
    "AGARWALEYE",
    588.4,
    0.9,
    1.43,
    0.19,
    48654,
    256062
   ],
   [
    "ARTEMISMED",
    327.05,
    2.08,
    -1.85,
    0.62,
    82107,
    133023
   ]
  ]
 },
 {
  "meta": [
   "Pharma APIs · Qualified supply",
   "Pharma API",
   "2",
   "Solara’s Q2 EBITDA margin rose from about 11.2% to 18.4% YoY. Narrowing ibuprofen losses contributed. This could be recovery.",
   "Anlon illustrates the distinction between intermediates and finished APIs. Check each plant’s qualified products.",
   "Require sustained volume growth and gross profit per kg across suppliers.",
   "GAAGAG",
   "33232",
   "Qualification protects individual molecules. Alternate sources and input swings erode pricing."
  ],
  "pulse": [
   12,
   22,
   20
  ],
  "score": 16.6,
  "up": 5,
  "n": 15,
  "hits": 1,
  "doc": "https://www.bseindia.com/corporates/download/390147/IPO%20Prior/DRHP_20250419224452.pdf#page=189",
  "src": "https://www.solara.co.in/uploads/2026/10/Press_Release_SE.pdf?v=1792140220#page=9",
  "co": [
   {
    "t": "SOLARA",
    "name": "Solara Active Pharma Sciences",
    "role": "API manufacturing",
    "h": [
     [
      300,
      58
     ],
     [
      273,
      45
     ],
     [
      319,
      57
     ],
     [
      314,
      35
     ],
     [
      349,
      37
     ],
     [
      387,
      58
     ],
     [
      382,
      62
     ],
     [
      417,
      77
     ]
    ],
    "url": "https://www.screener.in/company/SOLARA/consolidated/",
    "rank": 3
   },
   {
    "t": "LAURUSLABS",
    "name": "Laurus Labs",
    "role": "APIs and contract manufacturing",
    "h": [
     [
      1415,
      285
     ],
     [
      1720,
      421
     ],
     [
      1570,
      382
     ],
     [
      1653,
      403
     ],
     [
      1778,
      480
     ],
     [
      1812,
      512
     ],
     [
      2026,
      638
     ],
     [
      2206,
      750
     ]
    ],
    "url": "https://www.screener.in/company/LAURUSLABS/consolidated/",
    "rank": 0
   },
   {
    "t": "BAJAJHCARE",
    "name": "Bajaj HealthCare",
    "role": "APIs and intermediates",
    "h": [
     [
      123,
      22
     ],
     [
      154,
      12
     ],
     [
      149,
      25
     ],
     [
      148,
      27
     ],
     [
      161,
      31
     ],
     [
      153,
      23
     ],
     [
      166,
      29
     ],
     [
      176,
      31
     ]
    ],
    "url": "https://www.screener.in/company/BAJAJHCARE/",
    "rank": 0
   },
   {
    "t": "ALIVUS",
    "name": "Alivus Life Sciences",
    "role": "Merchant APIs",
    "h": [
     [
      642,
      190
     ],
     [
      650,
      198
     ],
     [
      602,
      172
     ],
     [
      588,
      179
     ],
     [
      673,
      231
     ],
     [
      689,
      215
     ],
     [
      640,
      212
     ],
     [
      682,
      265
     ]
    ],
    "url": "https://www.screener.in/company/ALIVUS/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "LAURUSLABS",
    2701.9,
    0.55,
    -7.34,
    0.44,
    1130059,
    2544486
   ],
   [
    "GRANULES",
    820,
    1,
    -2.91,
    0.52,
    558399,
    1068224
   ],
   [
    "SUPRIYA",
    641,
    0.09,
    -2.75,
    0.56,
    156521,
    279625
   ],
   [
    "AARTIDRUGS",
    525.9,
    3.66,
    -2.52,
    0.38,
    195538,
    517264
   ],
   [
    "SHILPAMED",
    937,
    -0.34,
    -1.91,
    0.24,
    178152,
    735708
   ],
   [
    "IOLCP",
    153.9,
    2,
    -0.74,
    0.6,
    808594,
    1358023
   ],
   [
    "SOLARA",
    796,
    7.98,
    4.61,
    2.02,
    763527,
    378023
   ],
   [
    "SMSPHARMA",
    455.7,
    -0.88,
    -9.89,
    0.47,
    114483,
    243421
   ],
   [
    "BAJAJHCARE",
    512,
    4.65,
    8.86,
    0.47,
    1842331,
    3954558
   ],
   [
    "ORCHPHARMA",
    1000.1,
    -1.34,
    -7.62,
    0.23,
    37816,
    166107
   ],
   [
    "ALIVUS",
    1552,
    -0.83,
    3.47,
    0.38,
    75233,
    196462
   ],
   [
    "JUBLPHARMA",
    1162,
    0.89,
    -0.97,
    0.22,
    65213,
    290221
   ],
   [
    "AAREYDRUGS",
    119,
    2.95,
    5.34,
    0.62,
    136977,
    219896
   ],
   [
    "AHCL",
    27.1,
    2.69,
    1.76,
    0.91,
    2415674,
    2662018
   ],
   [
    "KOPRAN",
    259,
    2.01,
    -6.85,
    0.35,
    248847,
    707062
   ]
  ]
 },
 {
  "meta": [
   "Domestic formulations · Distribution",
   "Domestic formulations",
   "4",
   "Zota’s Davaindia network grew from 2,825 to 2,840 stores during Q2. Sales grew but operating profit fell YoY.",
   "Mankind describes chronic disease demand. Repeat prescriptions and store productivity must be checked separately.",
   "Monitor same-store sales, chronic mix and operating profit per outlet.",
   "GGAGGA",
   "33332",
   "Distribution and physician relationships take time to build. Alternative brands limit pricing."
  ],
  "pulse": [
   14,
   14,
   17
  ],
  "score": 14.6,
  "up": 12,
  "n": 24,
  "hits": 2,
  "doc": "https://www.axiscapital.co.in/contents/Mankind-Pharma-Limited-DRHP-1741168619.pdf#page=191",
  "src": "https://nsearchives.nseindia.com/corporate/ZOTA_01102026183751_StoreUpdate01072026.pdf#page=1",
  "co": [
   {
    "t": "ZOTA",
    "name": "Zota Health Care",
    "role": "Generic pharmacy network",
    "h": [
     [
      72,
      -6
     ],
     [
      97,
      2
     ],
     [
      104,
      4
     ],
     [
      129,
      6
     ],
     [
      143,
      0
     ],
     [
      163,
      9
     ],
     [
      174,
      -12
     ],
     [
      199,
      3
     ]
    ],
    "url": "https://www.screener.in/company/ZOTA/consolidated/",
    "rank": 2
   },
   {
    "t": "SYNCOMF",
    "name": "Syncom Formulations (India)",
    "role": "Generic formulations",
    "h": [
     [
      128,
      15
     ],
     [
      149,
      18
     ],
     [
      117,
      16
     ],
     [
      122,
      18
     ],
     [
      115,
      21
     ],
     [
      135,
      22
     ],
     [
      126,
      26
     ],
     [
      142,
      32
     ]
    ],
    "url": "https://www.screener.in/company/SYNCOMF/consolidated/",
    "rank": 4
   },
   {
    "t": "MANKIND",
    "name": "Mankind Pharma",
    "role": "Branded domestic medicines",
    "h": [
     [
      3199,
      816
     ],
     [
      3079,
      683
     ],
     [
      3570,
      847
     ],
     [
      3697,
      921
     ],
     [
      3567,
      919
     ],
     [
      3443,
      930
     ],
     [
      4031,
      1056
     ],
     [
      4338,
      1171
     ]
    ],
    "url": "https://www.screener.in/company/MANKIND/consolidated/",
    "rank": 0
   },
   {
    "t": "TORNTPHARM",
    "name": "Torrent Pharmaceuticals",
    "role": "Chronic therapies",
    "h": [
     [
      2809,
      914
     ],
     [
      2959,
      964
     ],
     [
      3178,
      1032
     ],
     [
      3302,
      1083
     ],
     [
      3303,
      1088
     ],
     [
      4197,
      1356
     ],
     [
      4921,
      1664
     ],
     [
      4979,
      1666
     ]
    ],
    "url": "https://www.screener.in/company/TORNTPHARM/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "AJANTPHARM",
    3260,
    -1.94,
    -1.59,
    0.61,
    54575,
    89341
   ],
   [
    "MANKIND",
    2835,
    -0.4,
    0.89,
    0.41,
    150662,
    371610
   ],
   [
    "ALKEM",
    5275,
    -0.56,
    -0.01,
    0.27,
    29939,
    111703
   ],
   [
    "TORNTPHARM",
    5130,
    -1.06,
    0.29,
    0.73,
    214699,
    295227
   ],
   [
    "CIPLA",
    1482.1,
    -1.74,
    -3.55,
    0.41,
    794805,
    1936151
   ],
   [
    "IPCALAB",
    1800.6,
    -0.65,
    0.46,
    0.17,
    47155,
    277196
   ],
   [
    "RPGLIFE",
    2439,
    -2.51,
    -2.63,
    0.68,
    2631,
    3875
   ],
   [
    "EMCURE",
    2221.5,
    0.89,
    -0.64,
    0.27,
    58775,
    215911
   ],
   [
    "FDC",
    347.7,
    -0.49,
    -0.76,
    0.24,
    25732,
    105985
   ],
   [
    "ZOTA",
    1452.7,
    3.47,
    5.28,
    2.82,
    132397,
    46991
   ],
   [
    "MOREPENLAB",
    73.25,
    4.99,
    -5.37,
    0.83,
    1643246,
    1985654
   ],
   [
    "STAR",
    991,
    -0.12,
    2.91,
    0.36,
    93290,
    257878
   ],
   [
    "LINCOLN",
    634,
    -0.44,
    -3.59,
    0.29,
    39895,
    135688
   ],
   [
    "BAFNAPH",
    672.7,
    1.99,
    6.04,
    0.32,
    3012,
    9560
   ],
   [
    "INDOCO",
    264.8,
    2.01,
    5.76,
    0.29,
    392996,
    1349278
   ],
   [
    "AMANTA",
    181.6,
    -2.91,
    -0.39,
    0.78,
    234494,
    298828
   ],
   [
    "BALPHARMA",
    81.99,
    1.23,
    2.72,
    0.46,
    4168,
    8975
   ],
   [
    "BLISSGVS",
    681,
    -4.88,
    -8.9,
    0.48,
    71466,
    147667
   ],
   [
    "GUFICBIO",
    404,
    2.59,
    -1.34,
    0.34,
    15046,
    43935
   ],
   [
    "JAGSNPHARM",
    223.5,
    0.08,
    3.11,
    0.32,
    39041,
    123057
   ],
   [
    "SAKAR",
    984,
    -0.06,
    0.38,
    0.45,
    31811,
    69988
   ],
   [
    "SYNCOMF",
    31.03,
    7.41,
    2.34,
    1.29,
    60455732,
    46696726
   ],
   [
    "VINEETLAB",
    39.5,
    6.01,
    4.33,
    0.39,
    120538,
    305643
   ],
   [
    "ZIMLAB",
    166.22,
    -0.78,
    -3.8,
    1.16,
    543063,
    466182
   ]
  ]
 },
 {
  "meta": [
   "Biotech · Biosimilars and vaccines",
   "Biotech",
   "3",
   "Biocon disclosed a $400m ten-year pertuzumab agreement in Brazil. This contract value is not current revenue.",
   "Infinion’s industry discussion documents biologic approvals. The stage applies to biosimilars only. Other platforms are comparisons.",
   "Check contracted shipments, tender prices and cash margins after R&D.",
   "GAAGGG",
   "53243",
   "Clinical comparability and manufacturing know-how restrict entry. Tenders concentrate buyer power."
  ],
  "pulse": [
   15,
   14,
   8
  ],
  "score": 13.3,
  "up": 1,
  "n": 4,
  "hits": 0,
  "doc": "https://www.bseindia.com/corporates/download/313603/Infinion%20Biopharma%20Limited%20-%20DRHP_20210831135951.pdf#page=103",
  "src": "https://www.biocon.com/docs/Investor-Calls-Presentation-Q2FY27.pdf#page=11",
  "co": [
   {
    "t": "BIOCON",
    "name": "Biocon",
    "role": "Biosimilars",
    "h": [
     [
      3821,
      752
     ],
     [
      4417,
      1078
     ],
     [
      3942,
      766
     ],
     [
      4296,
      835
     ],
     [
      4173,
      834
     ],
     [
      4517,
      1020
     ],
     [
      4336,
      847
     ],
     [
      4389,
      831
     ]
    ],
    "url": "https://www.screener.in/company/BIOCON/consolidated/",
    "rank": 0
   },
   {
    "t": "PANACEABIO",
    "name": "Panacea Biotec",
    "role": "Vaccines · adjacent",
    "h": [
     [
      163,
      8
     ],
     [
      133,
      -27
     ],
     [
      167,
      -1
     ],
     [
      141,
      -18
     ],
     [
      165,
      12
     ],
     [
      167,
      3
     ],
     [
      200,
      6
     ],
     [
      190,
      16
     ]
    ],
    "url": "https://www.screener.in/company/PANACEABIO/consolidated/",
    "rank": 0
   },
   {
    "t": "SUVEN",
    "name": "Suven Life Sciences",
    "role": "Clinical drug research · adjacent",
    "h": [
     [
      2,
      -39
     ],
     [
      1,
      -44
     ],
     [
      2,
      -51
     ],
     [
      1,
      -80
     ],
     [
      3,
      -103
     ],
     [
      2,
      -51
     ],
     [
      4,
      -132
     ],
     [
      1,
      -111
     ]
    ],
    "url": "https://www.screener.in/company/SUVEN/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "BIOCON",
    427.45,
    -0.85,
    2.04,
    0.36,
    1968026,
    5447826
   ],
   [
    "PANACEABIO",
    357,
    -0.14,
    -3.63,
    0.03,
    11066,
    358483
   ],
   [
    "SPARC",
    155.5,
    0.18,
    -5.27,
    0.35,
    253484,
    730424
   ],
   [
    "SUVEN",
    276.8,
    -0.68,
    -5.43,
    0.19,
    154976,
    795868
   ]
  ]
 },
 {
  "meta": [
   "Pharma inputs · Excipients and capsules",
   "Pharma Pkg",
   "3",
   "Sudeep reported Q2 sales of ₹196.7 crore, up 21% YoY across its businesses. The source packaging tile includes ingredient suppliers.",
   "Sudeep’s filing distinguishes pharmaceutical excipients from other ingredients. Track the qualified product mix.",
   "Check pharma-specific volumes, repeat orders and margins excluding food ingredients.",
   "GAAGGA",
   "43333",
   "Changing a qualified input can require revalidation. Standard grades face competitive pricing."
  ],
  "pulse": [
   4,
   20,
   17
  ],
  "score": 11.4,
  "up": 2,
  "n": 4,
  "hits": 0,
  "doc": "https://www.bseindia.com/corporates/download/367471/IPO%20Prior/Sudeep_Pharma_Limited_DRHP_20250624230813.pdf#page=1",
  "src": "https://nsearchives.nseindia.com/corporate/SUDEEPPHARMALIMITED_28102026200739_Intimation_with_presentation.pdf#page=6",
  "co": [
   {
    "t": "SUDEEPPHRM",
    "name": "Sudeep Pharma",
    "role": "Mineral excipients",
    "h": [
     [
      116,
      39
     ],
     [
      158,
      59
     ],
     [
      125,
      44
     ],
     [
      163,
      55
     ],
     [
      172,
      60
     ],
     [
      182,
      63
     ],
     [
      158,
      55
     ],
     [
      197,
      73
     ]
    ],
    "url": "https://www.screener.in/company/SUDEEPPHRM/consolidated/",
    "rank": 8
   },
   {
    "t": "SIGACHI",
    "name": "Sigachi Industries",
    "role": "Cellulose excipients",
    "h": [
     [
      139.42,
      33.17
     ],
     [
      128.2,
      28.55
     ],
     [
      128.25,
      24.11
     ],
     [
      110.48,
      7.52
     ],
     [
      117.21,
      5.72
     ],
     [
      121.9,
      16.41
     ],
     [
      121.27,
      16.51
     ],
     [
      130.46,
      18.12
     ]
    ],
    "url": "https://www.screener.in/company/SIGACHI/consolidated/",
    "rank": 0
   },
   {
    "t": "NATCAPSUQ",
    "name": "Natural Capsules",
    "role": "Empty capsules",
    "h": [
     [
      43.83,
      4.27
     ],
     [
      44.97,
      4.39
     ],
     [
      45.2,
      0.32
     ],
     [
      45.8,
      -0.89
     ],
     [
      37.75,
      -2.32
     ],
     [
      58.45,
      1.33
     ],
     [
      48.71,
      1.12
     ],
     [
      51.15,
      3.01
     ]
    ],
    "url": "https://www.screener.in/company/NATCAPSUQ/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "SIGACHI",
    27.38,
    2.66,
    -4.17,
    0.09,
    378363,
    4010185
   ],
   [
    "SUDEEPPHRM",
    1599.9,
    3.29,
    7.33,
    0.59,
    195279,
    333704
   ],
   [
    "BI",
    91.82,
    0.55,
    -9.34,
    0.06,
    4722,
    77496
   ],
   [
    "NATCAPSUQ",
    146,
    -1.25,
    1.39,
    0.04,
    64,
    1569
   ]
  ]
 },
 {
  "meta": [
   "Medical devices · Consumables",
   "Medical devices",
   "3",
   "Poly Medicure standalone export growth moved from 10.1% YoY in Q1 to 14.7% in Q2. Focus on repeat consumables.",
   "Laxmi Dental illustrates access through a dental network. Dental labs and home devices are adjacent comparisons.",
   "Track export approvals, repeat orders and gross margin per unit.",
   "GAAGGG",
   "43333",
   "Approvals and hospital distribution restrict entry. Procurement tenders limit margins."
  ],
  "pulse": [
   11,
   9,
   6
  ],
  "score": 9.4,
  "up": 3,
  "n": 7,
  "hits": 0,
  "doc": "https://www.bseindia.com/corporates/download/381245/IPO%20Prior/01DRHP_20240913145431.pdf#page=1",
  "src": "https://nsearchives.nseindia.com/corporate/POLYMED_05112026145136_INVESTOR_PRESENTATION_SIGNED.pdf#page=22",
  "co": [
   {
    "t": "POLYMED",
    "name": "Poly Medicure",
    "role": "Hospital consumables",
    "h": [
     [
      424,
      114
     ],
     [
      441,
      119
     ],
     [
      403,
      106
     ],
     [
      444,
      115
     ],
     [
      494,
      111
     ],
     [
      535,
      110
     ],
     [
      525,
      125
     ],
     [
      581,
      138
     ]
    ],
    "url": "https://www.screener.in/company/POLYMED/consolidated/",
    "rank": 9
   },
   {
    "t": "LAXMIDENTL",
    "name": "Laxmi Dental",
    "role": "Dental products · adjacent",
    "h": [
     [
      62,
      10
     ],
     [
      61,
      10
     ],
     [
      66,
      12
     ],
     [
      72,
      11
     ],
     [
      66,
      7
     ],
     [
      74,
      14
     ],
     [
      75,
      14
     ],
     [
      80,
      15
     ]
    ],
    "url": "https://www.screener.in/company/LAXMIDENTL/consolidated/",
    "rank": 0
   },
   {
    "t": "NURECA",
    "name": "Nureca",
    "role": "Home devices · adjacent",
    "h": [
     [
      26.46,
      -4.01
     ],
     [
      31.74,
      1.2
     ],
     [
      34.18,
      -0.56
     ],
     [
      37.74,
      3.27
     ],
     [
      39.64,
      3.25
     ],
     [
      35.41,
      -5.78
     ],
     [
      40.34,
      3.42
     ],
     [
      58.53,
      5.23
     ]
    ],
    "url": "https://www.screener.in/company/NURECA/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "POLYMED",
    2006,
    3.64,
    1.81,
    0.52,
    141900,
    270622
   ],
   [
    "LAXMIDENTL",
    195,
    -0.06,
    -5.28,
    0.06,
    27084,
    491432
   ],
   [
    "TARSONS",
    255.9,
    -0.52,
    -2.44,
    0.16,
    6630,
    41134
   ],
   [
    "NURECA",
    275.15,
    0.53,
    0.73,
    0.25,
    1473,
    5935
   ],
   [
    "CUPID",
    210.21,
    6.09,
    -48.14,
    9.98,
    196642831,
    19713384
   ],
   [
    "BOROSCI",
    111,
    1.28,
    -3.35,
    0.21,
    14778,
    69548
   ],
   [
    "QMSMEDI",
    143,
    -1.85,
    0.4,
    0.24,
    5444,
    23101
   ]
  ]
 },
 {
  "meta": [
   "Healthcare services · Dialysis networks",
   "HC services",
   "3",
   "NephroPlus reached 570 clinics across six countries. The stage applies to dialysis. Distribution and elder care are adjacent.",
   "Nephrocare’s filing describes the dialysis model. Reimbursement and collection times matter as clinics expand.",
   "Check treatments per machine, mature clinic contribution and receivable days.",
   "GAAGGG",
   "33243",
   "Clinical delivery is local and recurring. Large payers and alternative centres constrain pricing."
  ],
  "pulse": [
   5,
   13,
   15
  ],
  "score": 9.4,
  "up": 0,
  "n": 4,
  "hits": 0,
  "doc": "https://www.bseindia.com/corporates/download/348102/IPO%20Prior/Nephrocare_Health_Services_Limited_DRHP_20250726081144.pdf#page=23",
  "src": "https://nsearchives.nseindia.com/corporate/NEPHROCARE1_03112026180852_finalpressrelease.pdf#page=2",
  "co": [
   {
    "t": "NEPHROPLUS",
    "name": "Nephrocare Health Services",
    "role": "Dialysis clinics",
    "h": [
     [
      197,
      44
     ],
     [
      219,
      51
     ],
     [
      228,
      48
     ],
     [
      246,
      64
     ],
     [
      260,
      61
     ],
     [
      266,
      51
     ],
     [
      282,
      60
     ],
     [
      303,
      63
     ]
    ],
    "url": "https://www.screener.in/company/NEPHROPLUS/consolidated/",
    "rank": 0
   },
   {
    "t": "ENTERO",
    "name": "Entero Healthcare Solutions",
    "role": "Medical distribution · adjacent",
    "h": [
     [
      1359,
      50
     ],
     [
      1339,
      49
     ],
     [
      1404,
      50
     ],
     [
      1571,
      62
     ],
     [
      1707,
      68
     ],
     [
      1910,
      86
     ],
     [
      1940,
      97
     ],
     [
      2087,
      111
     ]
    ],
    "url": "https://www.screener.in/company/ENTERO/consolidated/",
    "rank": 0
   },
   {
    "t": "MAXIND",
    "name": "Max India",
    "role": "Elder care · adjacent",
    "h": [
     [
      35,
      -30
     ],
     [
      42,
      -41
     ],
     [
      37,
      -28
     ],
     [
      45,
      -31
     ],
     [
      43,
      -36
     ],
     [
      66,
      -15
     ],
     [
      60,
      -34
     ],
     [
      87,
      -20
     ]
    ],
    "url": "https://www.screener.in/company/MAXIND/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "ENTERO",
    1727,
    3.42,
    -1.1,
    0.99,
    98819,
    100307
   ],
   [
    "NEPHROPLUS",
    684.95,
    -0.55,
    -1.36,
    0.88,
    56342,
    64306
   ],
   [
    "MAXIND",
    140,
    3.59,
    -2.95,
    0.63,
    19711,
    31193
   ],
   [
    "BALAXI",
    28.12,
    -0.64,
    -7.47,
    0.55,
    18216,
    33112
   ]
  ]
 },
 {
  "meta": [
   "Diagnostics · Integrated networks",
   "Diagnostics",
   "4",
   "Vijaya reported 16.5% Q2 volume growth and approximately 20% growth at existing centres. Five of six sampled shares rose over five sessions.",
   "Vijaya identifies radiology equipment and trained operators as constraints. Pathology-only networks have different economics.",
   "Track same-centre volumes, scan utilisation and returns on new sites.",
   "GGAGGG",
   "43332",
   "Specialist imaging and local density raise barriers. Routine tests face price competition."
  ],
  "pulse": [
   6,
   8,
   12
  ],
  "score": 7.8,
  "up": 5,
  "n": 6,
  "hits": 0,
  "doc": "https://investmentbank.kotak.com/downloads/vijaya-diagnostic-centre-limited-DRHP.pdf#page=111",
  "src": "https://nsearchives.nseindia.com/corporate/VIJAYA_03112026203436_VDCL_Investor_Pres_03112026.pdf#page=7",
  "co": [
   {
    "t": "THYROCARE",
    "name": "Thyrocare Technologies",
    "role": "Centralised pathology",
    "h": [
     [
      166,
      42
     ],
     [
      187,
      57
     ],
     [
      193,
      58
     ],
     [
      217,
      71
     ],
     [
      196,
      58
     ],
     [
      224,
      75
     ],
     [
      240,
      77
     ],
     [
      271,
      89
     ]
    ],
    "url": "https://www.screener.in/company/THYROCARE/consolidated/",
    "rank": 0
   },
   {
    "t": "METROPOLIS",
    "name": "Metropolis Healthcare",
    "role": "Pathology network",
    "h": [
     [
      323,
      72
     ],
     [
      345,
      62
     ],
     [
      386,
      90
     ],
     [
      429,
      108
     ],
     [
      406,
      95
     ],
     [
      425,
      108
     ],
     [
      450,
      111
     ],
     [
      497,
      134
     ]
    ],
    "url": "https://www.screener.in/company/METROPOLIS/consolidated/",
    "rank": 0
   },
   {
    "t": "VIJAYA",
    "name": "Vijaya Diagnostic Centre",
    "role": "Integrated imaging and pathology",
    "h": [
     [
      156,
      62
     ],
     [
      162,
      65
     ],
     [
      177,
      71
     ],
     [
      189,
      79
     ],
     [
      193,
      83
     ],
     [
      207,
      92
     ],
     [
      219,
      95
     ],
     [
      242,
      107
     ]
    ],
    "url": "https://www.screener.in/company/VIJAYA/",
    "rank": 0
   },
   {
    "t": "LALPATHLAB",
    "name": "Dr. Lal PathLabs",
    "role": "Pathology network",
    "h": [
     [
      597,
      154
     ],
     [
      603,
      169
     ],
     [
      670,
      192
     ],
     [
      731,
      224
     ],
     [
      660,
      179
     ],
     [
      703,
      187
     ],
     [
      798,
      248
     ],
     [
      874,
      280
     ]
    ],
    "url": "https://www.screener.in/company/LALPATHLAB/consolidated/",
    "rank": 0
   }
  ],
  "quotes": [
   [
    "LALPATHLAB",
    1967.9,
    -0.62,
    1.38,
    0.29,
    90861,
    316303
   ],
   [
    "METROPOLIS",
    663.45,
    -0.48,
    5.01,
    0.24,
    82682,
    345508
   ],
   [
    "VIJAYA",
    1577.9,
    -1.08,
    -1.88,
    0.4,
    45056,
    113919
   ],
   [
    "THYROCARE",
    497.5,
    1.12,
    3.58,
    0.44,
    126400,
    285225
   ],
   [
    "KRSNAA",
    569,
    3.62,
    0.59,
    0.07,
    52792,
    729264
   ],
   [
    "SURAKSHA",
    320,
    2.56,
    2.04,
    0.23,
    286660,
    1233127
   ]
  ]
 }
];
function withHealth(b){
 if(b.id!=='2027Q4'||b.rows.some(r=>r[0]===2))return b;
 const rows=[],reviews={},proof={},codes={},history={},sources=b.sources.slice(),facts={};
 for(const [index,a] of healthcare.entries()){
  const [title,short,j,why,filing,watch,markers,forces]=a.meta;
  reviews[title]=[Number(j)-1,short,why,watch,a.src];
  const members=a.co.map(c=>{
   const t=c.t,quote=a.quotes.find(r=>r[0]===t);
   if(!quote||history[t])throw Error('Invalid healthcare record '+t);
   codes[t]=t;history[t]=c.h;
   facts[t]={quote,rank:c.rank,url:c.url};
   proof[t]=[c.role.includes('adjacent')?'Adjacent':'Mapped',c.role+'. Whole-company results may include other activities.',c.url+'#quarters'];
   return [t,c.name,c.role,c.role,watch,String(sources.push(c.url+'#quarters')-1)];
  });
  rows.push([2,title,why,watch,members,[...forces].reduce((s,v)=>s+Number(v),0),index]);
 }
 const results=analyse({rows,reviews,codes,history});
 const hcCompanies=results.all.map(x=>({...x,i:b.rows.length+x.i,...facts[x.ticker]}));
 return {...b,rows:b.rows.concat(rows),sources,hcCompanies,healthcare,
  reviews:{...b.reviews,...reviews},history:{...b.history,...history},
  earnings:{...b.earnings,...results.earnings},codes:{...b.codes,...codes},proof:{...b.proof,...proof}};
}

// Q4 FY27 Consumption supplement. Keep the archived weekly PVM and rankings intact.
const consumerStudy=[
{"i":8,"tile":"Auto - OEM 2W/3W/EV","pulse":[28,21,21],"count":7,"liquid":6,"full":1,"partial":2,"name":"Premium motorcycles & two-wheelers","short":"Two-wheelers","stage":4,"why":"Royal Enfield sold 151,474 motorcycles in December 2026, up 46% YoY. Premium motorcycle demand is the lead signal. Electric scooters are a separate comparison.","watch":"Track retail registrations, dealer inventory and premium mix. Charging access remains a constraint for the electric comparison group.","markers":"GGAGGG","forces":"43333","moat":"Dealer reach and product development slow entry. Brand strength helps, but alternative models and input costs constrain pricing.","source":"https://nsearchives.nseindia.com/corporate/EICHERMOT_01012027113537_EMLMonthlyBusinessUpdate1stJanuary2027Signed.pdf#page=3","filing":"https://www.axiscapital.co.in/wp-content/uploads/Ather-Energy-Limited-DRHP.pdf#page=73","stocks":[{"t":"EICHERMOT","name":"Eicher Motors","id":"EICHERMOT","role":"Royal Enfield motorcycles","history":[[4973,1201],[5241,1258],[5042,1203],[6172,1512],[6114,1557],[6080,1514],[6632,1591],[7422,1760]],"financials":"https://www.screener.in/company/EICHERMOT/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/EICHERMOT/history/","close":8846,"day":4.25,"week":6.13,"rv":3.64,"rsi":75.56,"prior":65.6,"rv5":1.1,"turnover":310.25,"fast":8471.72,"slow":8337.44,"flags":[true,true,true]},{"t":"BAJAJ_AUTO","name":"Bajaj Auto","id":"BAJAJ-AUTO","role":"Motorcycles and three-wheelers","history":[[13169,2751],[12646,2358],[13133,2793],[15735,2829],[16204,3730],[17832,3075],[21689,4528],[25126,4896]],"financials":"https://www.screener.in/company/BAJAJ-AUTO/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/BAJAJ_AUTO/history/","close":10845,"day":0.05,"week":4.43,"rv":0.79,"rsi":62.88,"prior":62.76,"rv5":0.98,"turnover":374.15,"fast":10542,"slow":10486.97,"flags":[true,false,true]},{"t":"HEROMOTOCO","name":"Hero MotoCorp","id":"HEROMOTOCO","role":"Commuter motorcycles and scooters","history":[[10260,1416],[9970,1441],[9728,1413],[12218,1766],[12487,1752],[12978,1870],[13126,1702],[14970,1997]],"financials":"https://www.screener.in/company/HEROMOTOCO/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/HEROMOTOCO/history/","close":5260,"day":-1.31,"week":0.57,"rv":1.03,"rsi":46.5,"prior":50.16,"rv5":0.57,"turnover":335.26,"fast":5280.33,"slow":5319.57,"flags":[false,false,false]},{"t":"TVSMOTOR","name":"TVS Motor Company","id":"TVSMOTOR","role":"Motorcycles, scooters and three-wheelers","history":[[11035,1633],[11542,1904],[12210,1803],[14051,2110],[14756,2267],[15053,2172],[16296,2343],[19474,2721]],"financials":"https://www.screener.in/company/TVSMOTOR/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/TVSMOTOR/history/","close":4399,"day":1.64,"week":3.75,"rv":0.79,"rsi":54.68,"prior":49.89,"rv5":0.98,"turnover":335.96,"fast":4330.95,"slow":4345.65,"flags":[false,false,false]},{"t":"ATHERENERG","name":"Ather Energy","id":"ATHERENERG","role":"Electric scooters","history":[[634.9,-140.7],[676.08,-172.29],[644.58,-134.3],[898.88,-132.55],[953.64,-71.93],[1174.66,-69.58],[1216.92,-33.09],[1464.24,11.64]],"financials":"https://www.screener.in/company/ATHERENERG/#quarters","source":"https://stockanalysis.com/quote/nse/ATHERENERG/history/","close":2104,"day":0.3,"week":-2.62,"rv":0.6,"rsi":59.76,"prior":59.08,"rv5":0.82,"turnover":334.38,"fast":2120.43,"slow":2078.45,"flags":[false,false,false]},{"t":"OLAELEC","name":"Ola Electric Mobility","id":"OLAELEC","role":"Electric scooters","history":[[1045,-460],[611,-695],[828,-237],[690,-203],[470,-271],[265,-281],[455,-165],[421,-218]],"financials":"https://www.screener.in/company/OLAELEC/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/OLAELEC/history/","close":27.09,"day":-0.18,"week":-5.15,"rv":0.45,"rsi":35.71,"prior":35.87,"rv5":0.7,"turnover":466.17,"fast":28.49,"slow":29.72,"flags":[false,false,false]},{"t":"MERCURYEV","name":"Mercury Ev-Tech","id":"MERCURYEV","role":"Electric mobility","history":[[35.6,6.07],[30.68,-0.87],[22.57,2.12],[34.01,3.01],[25.29,2.38],[20.21,-2.34],[33.38,3.26],[30.09,6.38]],"financials":"https://www.screener.in/company/MERCURYEV/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/MERCURYEV/history/","close":29.39,"day":-0.88,"week":0.41,"rv":0.13,"rsi":39.24,"prior":40.3,"rv5":0.22,"turnover":4.85,"fast":29.81,"slow":30.91,"flags":[false,false,false]}]},
{"i":1,"tile":"Textiles - Home Txtl","pulse":[5,18,27],"count":5,"liquid":5,"full":1,"partial":2,"name":"Home textiles & bedding exports","short":"Home textiles","stage":3,"why":"Indo Count shipped 28 million metres in Q2 FY27 versus 51 million in the half year. Utility bedding and US brands broaden its offering. This is tentative evidence of a volume recovery.","watch":"Check repeat export orders, cotton costs and customer concentration before calling this structural acceleration.","markers":"GAAAGG","forces":"33232","moat":"Retailer qualifications slow supplier changes, but large overseas customers can negotiate on price.","source":"https://www.indocount.com/images/investor/Press-Release-on-Q2-H1-FY27.pdf#page=3","filing":"https://nsearchives.nseindia.com/corporate/ICIL_04112026140407_InvestorPresentation.pdf#page=17","stocks":[{"t":"ICIL","name":"Indo Count Industries","id":"ICIL","role":"Bedding and US brands","history":[[1152,146],[1023,90],[959,111],[1062,104],[1063,91],[1058,86],[1207,143],[1673,233]],"financials":"https://www.screener.in/company/ICIL/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/ICIL/history/","close":725,"day":5.69,"week":6.33,"rv":1.69,"rsi":69.59,"prior":61.75,"rv5":0.38,"turnover":30.37,"fast":688.87,"slow":670.8,"flags":[true,true,true]},{"t":"FAZE3Q","name":"Faze Three","id":"FAZE3Q","role":"Home furnishings","history":[[178,22],[211,25],[212,25],[207,5],[227,19],[277,34],[229,21],[265,32]],"financials":"https://www.screener.in/company/FAZE3Q/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/FAZE3Q/history/","close":672,"day":2.35,"week":0.23,"rv":0.08,"rsi":61.53,"prior":59.03,"rv5":0.09,"turnover":43.69,"fast":652.93,"slow":631.41,"flags":[true,false,true]},{"t":"WELSPUNLIV","name":"Welspun Living","id":"WELSPUNLIV","role":"Bed and bath textiles","history":[[2490,280],[2646,316],[2261,225],[2441,153],[2262,160],[2435,249],[2795,321],[2838,338]],"financials":"https://www.screener.in/company/WELSPUNLIV/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/WELSPUNLIV/history/","close":266.1,"day":-2.04,"week":-0.3,"rv":0.28,"rsi":46.43,"prior":50.06,"rv5":0.73,"turnover":98.04,"fast":271.49,"slow":273.3,"flags":[false,false,false]},{"t":"TRIDENT","name":"Trident","id":"TRIDENT","role":"Towels and bedding","history":[[1667,214],[1864,245],[1707,292],[1787,214],[1574,136],[1633,227],[1787,300],[1719,314]],"financials":"https://www.screener.in/company/TRIDENT/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/TRIDENT/history/","close":23.9,"day":1.36,"week":-2.29,"rv":0.15,"rsi":45.68,"prior":42.48,"rv5":0.14,"turnover":108.66,"fast":24.37,"slow":24.52,"flags":[false,false,false]},{"t":"HIMATSEIDE","name":"Himatsingka Seide","id":"HIMATSEIDE","role":"Integrated home textiles","history":[[692,112],[657,118],[657,121],[630,99],[611,95],[617,50],[621,88],[625,57]],"financials":"https://www.screener.in/company/HIMATSEIDE/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/HIMATSEIDE/history/","close":58.8,"day":2.03,"week":-6.15,"rv":0.15,"rsi":43.51,"prior":41.14,"rv5":0.16,"turnover":40.07,"fast":61.47,"slow":62.52,"flags":[false,false,false]}]},
{"i":37,"tile":"Cons Disc - Retail Apparel","pulse":[5,4,5],"count":6,"liquid":4,"full":1,"partial":2,"name":"Organised apparel & ethnic retail","short":"Apparel retail","stage":4,"why":"Sai Silks reported 86 stores across 25 cities by September 2026. The network is established. A sharp move in one stock does not establish a new demand cycle.","watch":"Compare same-store growth, inventory days and gross profit per square foot before funding expansion.","markers":"GAAAGG","forces":"34322","moat":"Store locations and inventory discipline matter. Shoppers face low switching costs and many competing formats.","source":"https://sskl.co.in/wp-content/uploads/2026/11/Q2-FY27-Results-Investor-Presentation.pdf#page=8","filing":"https://nsearchives.nseindia.com/annual_reports/AR_29862_KALAMANDIR_2025_2026_A_17305586_17072026175907.pdf#page=179","stocks":[{"t":"KALAMANDIR","name":"Sai Silks (Kalamandir)","id":"KALAMANDIR","role":"Ethnic apparel retail","history":[[449,79],[399,58],[379,57],[444,72],[411,70],[419,61],[375,52],[434,62]],"financials":"https://www.screener.in/company/KALAMANDIR/#quarters","source":"https://stockanalysis.com/quote/nse/KALAMANDIR/history/","close":100.5,"day":15.81,"week":11.43,"rv":9.44,"rsi":61.21,"prior":45.23,"rv5":2.04,"turnover":59.54,"fast":91.25,"slow":91.24,"flags":[true,true,true]},{"t":"TRENT","name":"Trent","id":"TRENT","role":"Fashion retail","history":[[4657,847],[4217,651],[4883,848],[4818,816],[5345,1081],[5028,911],[5755,1119],[5873,1057]],"financials":"https://www.screener.in/company/TRENT/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/TRENT/history/","close":3423,"day":1.33,"week":6.6,"rv":0.85,"rsi":68.36,"prior":65.54,"rv5":0.77,"turnover":448.58,"fast":3295.38,"slow":3260.49,"flags":[true,false,true]},{"t":"ABFRL","name":"Aditya Birla Fashion and Retail","id":"ABFRL","role":"Apparel and fashion formats","history":[[2201,293],[1719,199],[1831,106],[1982,62],[2374,302],[1990,188],[2026,111],[2030,7]],"financials":"https://www.screener.in/company/ABFRL/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/ABFRL/history/","close":33.26,"day":1.03,"week":0.88,"rv":0.88,"rsi":37.37,"prior":34.88,"rv5":0.86,"turnover":12.02,"fast":33.47,"slow":34.72,"flags":[false,false,false]},{"t":"ABLBL","name":"Aditya Birla Lifestyle Brands","id":"ABLBL","role":"Lifestyle brands","history":[[2138,333],[1942,309],[1841,263],[2038,317],[2343,412],[2174,352],[2046,308],[2266,360]],"financials":"https://www.screener.in/company/ABLBL/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/ABLBL/history/","close":75.65,"day":-0.49,"week":3.84,"rv":0.36,"rsi":52.53,"prior":53.85,"rv5":0.48,"turnover":14.13,"fast":74.4,"slow":74.76,"flags":[false,false,false]},{"t":"GOCOLORS","name":"Go Fashion (India)","id":"GOCOLORS","role":"Women’s bottomwear","history":[[214.73,69.79],[204.81,62.42],[222.83,68.71],[224.17,66.65],[194.89,52.1],[196.12,49.64],[222.84,60.94],[217.59,52.62]],"financials":"https://www.screener.in/company/GOCOLORS/#quarters","source":"https://stockanalysis.com/quote/nse/GOCOLORS/history/","close":222.67,"day":0.46,"week":-13.93,"rv":1.29,"rsi":29.34,"prior":28.28,"rv5":1.53,"turnover":2.79,"fast":237.46,"slow":245.66,"flags":[false,false,false]},{"t":"SHOPERSTOP","name":"Shoppers Stop","id":"SHOPERSTOP","role":"Department stores","history":[[1379.47,245.76],[1064,169.92],[1161.08,171.51],[1256.62,170.39],[1415.82,217.87],[1209.79,184.28],[1291.41,187.35],[1366.27,196.28]],"financials":"https://www.screener.in/company/SHOPERSTOP/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/SHOPERSTOP/history/","close":434.1,"day":0.79,"week":5.65,"rv":0.77,"rsi":76.12,"prior":74.94,"rv5":0.65,"turnover":7.07,"fast":414.37,"slow":404.18,"flags":[true,false,true]}]},
{"i":31,"tile":"Media - Advertising","pulse":[10,6,6],"count":3,"liquid":1,"full":1,"partial":1,"name":"Performance advertising & consumer acquisition","short":"Digital advertising","stage":3,"why":"Affle reported 21.2% revenue growth YoY and record conversions in Q2 FY27. The price-volume result came from Affle alone. This follows the sector map’s advertising classification.","watch":"Check revenue per conversion, cash collection and dependence on third-party platforms. Compare traditional agency work separately.","markers":"GGAGGG","forces":"42232","moat":"Conversion data and fraud controls help incumbents. Platforms control access and advertisers can shift budgets.","source":"https://affle.com/affle_news/affle-reports-robust-performance-for-q2-h1-fy2027","filing":"https://d2un9pqbzgw43g.cloudfront.net/main/Affle-India-Limited-Red-Herring.pdf#page=436","stocks":[{"t":"AFFLE","name":"Affle 3i","id":"AFFLE","role":"Conversion-based advertising","history":[[602,131],[602,134],[621,140],[647,146],[717,163],[724,161],[747,168],[784,181]],"financials":"https://www.screener.in/company/AFFLE/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/AFFLE/history/","close":1679,"day":9.25,"week":10.51,"rv":7.47,"rsi":62.78,"prior":49.84,"rv5":2.37,"turnover":90.98,"fast":1563.45,"slow":1555.94,"flags":[true,true,true]},{"t":"VERTOZ","name":"Vertoz","id":"VERTOZ","role":"Digital advertising platforms","history":[[66.2,8.28],[65.18,12.39],[70.49,9.99],[72.26,10.43],[75.42,13.47],[73.69,14.88],[81.64,15.09],[83.91,19.77]],"financials":"https://www.screener.in/company/VERTOZ/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/VERTOZ/history/","close":30.9,"day":-0.71,"week":-2.62,"rv":0.4,"rsi":33.82,"prior":34.65,"rv5":0.73,"turnover":0.3,"fast":31.99,"slow":33.36,"flags":[false,false,false]},{"t":"RKSWAMY","name":"R K Swamy","id":"RKSWAMY","role":"Integrated marketing services","history":[[76.79,5.94],[83.51,16.12],[77.57,6.11],[73.65,5.95],[88.66,9.66],[100.88,21.8],[83.62,8.74],[84.53,8.22]],"financials":"https://www.screener.in/company/RKSWAMY/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/RKSWAMY/history/","close":71.03,"day":-0.42,"week":1.2,"rv":0.39,"rsi":42.53,"prior":43.13,"rv5":0.61,"turnover":0.3,"fast":72.11,"slow":73.28,"flags":[false,false,false]}]},
{"i":12,"tile":"Cons Staples - Dairy","pulse":[21,22,25],"count":6,"liquid":3,"full":0,"partial":2,"name":"Value-added dairy & chilled foods","short":"Value-added dairy","stage":3,"why":"Milky Mist reported quarterly highs in sales and EBITDA, with protein products growing fastest. The commercial trend is promising. No liquid share cleared all three market tests.","watch":"Check milk procurement costs, cold-chain utilisation and premium product mix. Milky Mist sourced 94.51% of FY26 raw milk in Tamil Nadu.","markers":"GAGGGG","forces":"42333","moat":"Collection routes and chilling assets are hard to replicate. Milk price swings and competing brands limit margins.","source":"https://nsearchives.nseindia.com/corporate/MILKYMIST_08122026173828_intimationonupdatedinvestorpresentation8122026.pdf#page=13","filing":"https://storage.googleapis.com/marketbandhu.in/ipo_docs/2026/milky-mist-ipo-rhp.pdf#page=28","stocks":[{"t":"SCPL","name":"Sheetal Cool Products","id":"SCPL","role":"Ice cream and chilled foods","history":[[51.01,5.77],[93.55,20.54],[112.9,10.43],[55.91,6.21],[63.88,9.26],[133.31,15.29],[132.64,13.99],[65.31,8.36]],"financials":"https://www.screener.in/company/SCPL/#quarters","source":"https://stockanalysis.com/quote/nse/SCPL/history/","close":1018,"day":-1.16,"week":25.23,"rv":1.56,"rsi":87.98,"prior":91.59,"rv5":16.99,"turnover":16.28,"fast":898.42,"slow":827.96,"flags":[true,true,false]},{"t":"MILKYMIST","name":"Milky Mist Dairy Food","id":"MILKYMIST","role":"Protein products and dairy foods","history":[null,null,[678,81],[769,105],null,[850,134],[973,144],[1089,157]],"financials":"https://www.screener.in/company/MILKYMIST/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/MILKYMIST/history/","close":333.5,"day":2.88,"week":7.03,"rv":1.06,"rsi":62.37,"prior":57.14,"rv5":0.64,"turnover":41.32,"fast":317.58,"slow":317.46,"flags":[true,false,true]},{"t":"PARAGMILK","name":"Parag Milk Foods","id":"PARAGMILK","role":"Cheese and nutrition","history":[[885,74],[918,62],[852,58],[1008,71],[1013,68],[945,59],[945,68],[1241,99]],"financials":"https://www.screener.in/company/PARAGMILK/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/PARAGMILK/history/","close":363.6,"day":0.21,"week":2.48,"rv":0.32,"rsi":55.03,"prior":54.81,"rv5":0.44,"turnover":118.95,"fast":358.2,"slow":354.58,"flags":[true,false,false]},{"t":"HERITGFOOD","name":"Heritage Foods","id":"HERITGFOOD","role":"Fresh and value-added dairy","history":[[1034,72],[1048,78],[1137,73],[1113,77],[1119,63],[1158,52],[1338,62],[1320,74]],"financials":"https://www.screener.in/company/HERITGFOOD/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/HERITGFOOD/history/","close":352,"day":3.96,"week":1.22,"rv":1.55,"rsi":46.91,"prior":29.57,"rv5":0.74,"turnover":3.84,"fast":347.05,"slow":352.68,"flags":[false,true,false]},{"t":"HATSUN","name":"Hatsun Agro Product","id":"HATSUN","role":"Dairy and ice cream","history":[[2010,214],[2243,224],[2535,370],[2428,325],[2364,256],[2578,235],[3090,351],[2898,331]],"financials":"https://www.screener.in/company/HATSUN/#quarters","source":"https://stockanalysis.com/quote/nse/HATSUN/history/","close":1041.1,"day":1.48,"week":2.76,"rv":0.49,"rsi":46.27,"prior":41.8,"rv5":0.1,"turnover":3.63,"fast":1032.27,"slow":1047.76,"flags":[false,false,false]},{"t":"DODLA","name":"Dodla Dairy","id":"DODLA","role":"Milk procurement and dairy products","history":[[901,96],[910,84],[1007,83],[1019,93],[1025,79],[1074,54],[1198,65],[1196,64]],"financials":"https://www.screener.in/company/DODLA/consolidated/#quarters","source":"https://stockanalysis.com/quote/nse/DODLA/history/","close":1100,"day":0.13,"week":0.84,"rv":0.09,"rsi":63.29,"prior":63,"rv5":0.14,"turnover":5.2,"fast":1080.64,"slow":1063.9,"flags":[true,false,true]}]}
];
function withConsumption(b){
 if(b.id!=='2027Q4'||b.rows.some(r=>r[0]===4))return b;
 const rows=[],reviews={},codes={},history={},sources=b.sources.slice(),byTicker={};
 for(const [i,a] of consumerStudy.entries()){
  reviews[a.name]=[a.stage-1,a.short,a.why,a.watch,a.source];
  const members=a.stocks.map(s=>{
   const t=s.t;
   if(byTicker[t])throw Error('Duplicate consumption record '+t);
   byTicker[t]=s;codes[t]=s.id;
   history[t]=b.history[t]||s.history;
   return [t,s.name,s.role,s.role,a.watch,String(sources.push(s.financials)-1)];
  });
  rows.push([4,a.name,a.why,a.watch,members,[...a.forces].reduce((n,k)=>n+Number(k),0),i]);
 }
 const calculated=analyse({rows,reviews,codes,history});
 const consumerCompanies=calculated.all.map(x=>({...x,i:b.rows.length+x.i,consumer:byTicker[x.ticker],url:byTicker[x.ticker].financials.split('#')[0]}));
 return {...b,rows:b.rows.concat(rows),reviews:{...b.reviews,...reviews},sources,consumerStudy,consumerCompanies,
  codes:{...codes,...b.codes},history:{...history,...b.history},earnings:{...calculated.earnings,...b.earnings}};
}
// Restate display signals without changing stored releases or ranking inputs.
const expandedSeries={"APOLLO":[[148,38],[162,36],[134,41],[225,59],[252,50],[293,68],[251,54],[388,111]],"CYIENTDLM":[[444,28],[428,57],[278,25],[311,31],[303,28],[369,43],[374,39],[393,34]],"ZENTEC":[[152,44],[325,138],[158,64],[174,65],[178,67],[178,50],[142,38],[345,131]],"GVT&D":[[1074,180],[1153,252],[1330,388],[1538,396],[1701,455],[1637,445],[1836,461],[2027,550]],"POWERINDIA":[[1620,167],[1884,238],[1479,155],[1833,299],[2082,345],[2754,416],[2494,364],[2997,406]],"ENRIN":[[1517,335],[1880,358],[1785,340],[2646,479],[1911,461],[2394,498],[2486,586],[3453,822]],"QPOWER":[[73,17],[108,16],[177,31],[206,36],[284,79],[281,30],[233,41],[273,63]],"HFCL":[[1012,152],[801,-37],[871,28],[1043,190],[1211,228],[1824,314],[1915,414],[2542,630]],"STLTECH":[[998,106],[1052,125],[1019,132],[1034,129],[1257,120],[1441,195],[1910,385],[2529,812]],"IZMO":[[59,8],[60,11],[57,10],[60,14],[59,14],[109,15],[65,16],[66,16]],"TEJASNET":[[2642,372],[1907,122],[202,-136],[262,-294],[307,-134],[333,-118],[402,-100],[406,-107]],"SYRMA":[[870,80],[924,108],[944,87],[1146,115],[1264,159],[1465,174],[1589,162],[1990,193]],"NETWEB":[[334,43],[415,59],[301,45],[304,45],[805,98],[774,97],[820,121],[1323,197]],"PAYTM":[[1828,-223],[1912,-88],[1918,72],[2061,140],[2194,155],[2264,132],[2448,203],[2648,267]],"PINELABS":[[602,77],[599,57],[616,45],[650,75],[744,132],[701,106],[737,95],[806,126]],"MOBIKWIK":[[269,-48],[268,-56],[271,-41],[270,-15],[289,7],[289,10],[281,8],[296,16]],"GROWW":[[975,1014],[801,388],[904,483],[1019,603],[1216,720],[1505,938],[1501,970],[1502,968]],"MCX":[[301,193],[291,160],[373,241],[374,242],[666,494],[889,665],[702,494],[800,611]],"CDSL":[[278,161],[224,109],[259,130],[319,176],[304,160],[263,116],[293,138],[394,228]],"BSE":[[768,236],[847,484],[958,625],[1068,680],[1244,732],[1564,1041],[1566,1046],[1433,973]],"NSE":[null,null,[4032,3130],[3677,1484],null,[4968,3633],[4560,3546],[4067,3079]]};
function companySignal(series){
 const {changes}=profitCurve(series);
 const stages=changes.map((c,i)=>{
  if(!c)return [0,'No matching quarter'];
  if(!c.positive)return [1,'Operating loss or break-even'];
  if(c.op===null)return [2,'Profit recovered from a non-positive base'];
  const p=changes[i-1],a=changes[i-2];
  if(!p)return c.up?[2,'First comparable gain']:[0,'Need another comparison'];
  const sum=(j,k)=>series[j][k]+series[j-1][k];
  const sales=sum(i+4,0)>sum(i,0),profit=sum(i+4,1)>sum(i,1);
  if(!p.positive||p.op===null)return [2,'Recovery needs a second clean comparison'];
  if(c.op<=0&&p.op<=0)return [5,'Two quarters without profit growth'];
  if(!sales&&!profit&&!c.up)return [5,'Two-quarter sales and profit both stalled'];
  if(i===3&&changes.every(Boolean)&&a?.up&&p.up&&c.up&&a.op!==null&&
     a.op<p.op&&p.op<c.op&&p.margin>0&&c.margin>=0.5&&c.op>c.sales)
    return [3,'Profit growth accelerated twice with margin expansion'];
  if(sales&&profit&&((p.op>0&&c.op>0)||(p.sales>0&&c.sales>0)||(a?.up&&p.up)))
    return [4,c.up?'Sustained two-quarter growth':'Two-quarter growth intact · monitor latest dip'];
  if(c.up)return [2,'First joint gain after weakness'];
  if(!profit&&c.op<=0&&c.margin<0)return [5,'Two-quarter profit down or flat and latest margin lower'];
  return [0,'Mixed signals · review next quarter'];
 });
 return {changes,marks:stages};
}
function reassess(b){
 if(!b||b.id!=='2027Q4')return b;
 const history={...b.history,...expandedSeries};
 const earnings=Object.fromEntries(Object.entries(history).map(([t,v])=>[t,companySignal(v)]));
 return {...b,history,earnings,codes:{...b.codes,NSE:'544937'},signalVersion:2};
}
// December Dhruva signal watchlist plus the explicit Hero MotoCorp exclusion.
const coreSymbols=new Set('CARYSIL ANGELONE HBLENGINE CONTROLPR NEWGEN TRENT ACE POLYMED JASH NEULANDLAB POWERGRID POWERINDIA SYRMA TATAPOWER VBL BAJAJ-AUTO COLPAL TIPSMUSIC FINEORG ABBOTINDIA SONATSOFTW MSTCLTD BALAMINES SHANTIGEAR COFORGE SCHAEFFLER AIAENG KSB BECTORFOOD ACUTAAS CIPLA SUNPHARMA BRITANNIA GILLETTE AFFLE OFSS APARINDS APLAPOLLO ASIANPAINT ASTEC ASTRAL BALKRISIND CDSL CHOLAFIN CAMS CRAFTSMAN DEEPAKNTR LALPATHLAB ESABINDIA FIEMIND FCL GMMPFAUDLR GUFICBIO HAL HNDFDS IONEXCHANG KEI KPITTECH KRISHANA LTM MOLDTKPAC NH PAGEIND PERSISTENT PIIND PIDILITIND POLYCAB PSPPROJECT RAINBOW RAJRATAN RHIM SAKSOFT SIEMENS SBCL SIRCA SRF SUMICHEM SUPREMEIND TATAELXSI TCIEXP TIMKEN TITAN TIINDIA VGUARD VINATIORGA DATAPATTNS SAREGAMA SOLARINDS LIKHITHA ICICIBANK 3MINDIA AARTIIND ALKYLAMINE BAJFINANCE BHARATRAS BSE CERA CUB CRISIL DIVISLAB DIXON DMART EICHERMOT FAIRCHEMOR GALAXYSURF HAVELLS HDFCBANK HDFCLIFE HLEGLAS ICICIGI IEX IGL NAUKRI IRCTC KAJARIACER KOTAKBANK MASTEK METROPOLIS MGL UNOMINDA MRF NAVINFLUOR NESCO NESTLEIND NGLFINE PRIVISCL RELAXO TATACONSUM TCS INDIAMART SAFARI VIPIND CAPLIPOINT ELGIEQUIP CARBORUNIV BAJAJFINSV BLS MOTILALOFS BLUESTARCO RPGLIFE KOVAI TRITURBINE ANUP KFINTECH BIKAJI TORNTPHARM CCL MANORAMA TDPOWERSYS BEL M&M FEDERALBNK TVSMOTOR GVT&D PRICOLLTD LUPIN HONAUT LAURUSLABS CHOICEIN RADICO THANGAMAYL LUMAXTECH PRECWIRE ASTRAZEN VIMTALABS ESCORTS MCX RACLGEAR ENRIN HEROMOTOCO'.split(' '));
function isCore(t){return coreSymbols.has(t.replaceAll('_','-'))}
function page(settings,history,weeks) {
  history=history.map(b=>({...b,top:b.all.filter(x=>x.ok&&!isCore(x.ticker)).sort(compareQuarterly).slice(0,10).map(x=>x.ticker)}));
  weeks=weeks.map(w=>{
    const top=w.top.filter(t=>!isCore(t));
    return {...w,top,rows:w.rows.map(x=>({...x,rank:top.indexOf(x.t)+1||null}))}
  });
  history=history.map(b=>({...b,industrialTop:b.all.filter(x=>x.ok&&!isCore(x.ticker)&&b.rows[x.i][0]===0).sort(compareQuarterly).slice(0,10).map(x=>x.ticker)}));
  const name = escapeText(settings.name);
  const tagline = escapeText(settings.tagline);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} — ${tagline}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f8fe;color:#112b52;font:16px/1.5 system-ui,sans-serif}
header{background:white;border-bottom:1px solid #dce6f4;position:sticky;top:0}
nav,form{max-width:1120px;margin:auto;padding:16px 24px}
nav{display:flex;align-items:center;gap:12px}
.brand{font:700 26px Georgia,serif;letter-spacing:-.8px;color:#102f60;text-decoration:none}
.philosophy{display:block;margin-top:3px;font:italic 400 clamp(13px,1.3vw,16px)/1.3 Georgia,"Times New Roman",serif;letter-spacing:.01em;color:#315887;text-wrap:balance}
.tagline{font:400 13px Georgia,serif;letter-spacing:0;color:#4b6381}
nav button{margin-left:auto;cursor:pointer;padding:7px;border-radius:50%;width:40px;height:40px;flex:none;display:grid;place-items:center;background:none;border:1px solid #ccd9ed;color:#3a5a8a}
nav button:hover,button[aria-expanded=true]{background:#e5eeff;border-color:#3763ba;color:#1250a6}
form{padding-top:0}
input{width:100%;background:#f5f8fe;border-radius:10px;border:1px solid #ccd9ed;padding:12px 14px;font:inherit;color:inherit}
:focus-visible{outline:2px solid #1250a6;outline-offset:2px}
output{display:block;color:#4b6381;font-size:14px}
output:not(:empty){margin-top:10px}
@media(max-width:600px){nav,form{padding-inline:16px}nav{gap:9px}.brand{font-size:22px}.tagline{display:block;font-size:12px}}
main{max-width:1120px;margin:auto;padding:32px 24px}header{z-index:2}h1,h2,h3,p{margin:0}h1{font-size:clamp(24px,3vw,33px);letter-spacing:-1px;line-height:1.2}h2{font-size:19px;line-height:1.26;letter-spacing:-.4px}p,small{color:#526982;font-size:14px}small{font-size:12px}button,select{font:600 14px system-ui;cursor:pointer;color:#16457b;background:white;border:1px solid #d7e3f0;padding:10px 15px;border-radius:10px}.top,.row,.tabs{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.top{margin:0 0 19px}.tabs{justify-content:flex-start;margin:18px 0 22px;gap:6px}.tabs button.active{background:#10396c;color:white;border-color:#10396c}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(307px,100%),1fr));gap:15px}.card{display:flex;flex-direction:column;align-items:stretch;gap:13px;text-align:left;padding:20px;background:white;border:1px solid #dbe5f0;border-radius:16px;box-shadow:0 3px 10px #193e7005;color:#112b52;min-width:0}button.card:hover{border-color:#3e77c3;box-shadow:0 5px 15px #16487c12}button.card{font-weight:400;line-height:1.5}.pill{background:#e9f2ff;color:#144b91;padding:4px 9px;border-radius:6px;font:bold 11px system-ui;letter-spacing:.4px}.primary{background:linear-gradient(135deg,#102e59,#1556a0);color:white;border:0}.primary p,.primary small,.primary .foot{color:#e2eeff}.primary .pill{background:#ffffff21;color:white}.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #a4bbd644;padding-top:12px;color:#215795;font-size:13px}.key{font-size:11px;letter-spacing:1.1px;font-weight:750;color:#3868a1;text-transform:uppercase}.lead{padding:18px 20px;border-left:4px solid #246aca;background:#e7f1ff;border-radius:0 12px 12px 0;margin:17px 0 21px}.lead p{color:#163e71;margin-top:4px}.card b{font-size:12px;display:block;margin-bottom:3px;color:#1d497a}.card a{color:#225faa}footer{margin:23px 0;color:#53677d;font-size:13px}.back{margin-bottom:18px}select{max-width:100%}@media(max-width:600px){main{padding:20px 14px}.tabs button{padding:8px 11px}.card{padding:17px}} 
.tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px}.tabs button{padding:13px 4px;white-space:nowrap}.tabs button:hover:not(.active){border-color:#3763ba;background:#edf4ff}@media(max-width:780px){.tabs{display:flex}.tabs button{flex:auto;padding:10px 12px}}header nav{flex-wrap:nowrap} .card{overflow-wrap:anywhere}
.jcBox,#evidence{background:white;border:1px solid #dbe5f0;border-radius:16px;padding:18px;margin:15px 0}.jcBox h2,#evidence h2{margin:5px 0}.jcScroll{overflow-x:auto;margin:12px 0}.jcBody{min-width:790px}.jcBody svg{display:block;width:100%}.jcColumns{display:grid;grid-template-columns:repeat(5,1fr)}.jcColumns>div{padding:8px 5px}.jcColumns>div:nth-child(3){background:#e4f7f0;border-radius:0 0 10px 10px}.jcColumns h3{text-align:center;font-size:14px;margin-bottom:8px}.jcItem{display:block;width:100%;font-size:13px;padding:8px 4px;margin:4px 0;background:#f6f9ff;border:1px solid #e2eaf5}.jcItem:hover,.jcItem[aria-pressed=true],#focusToggle[aria-pressed=true]{color:white;background:#007661}.jcShort{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px;margin:14px 0}.jcFacts{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:15px 0}.jcFacts b{display:block;color:#10396c}#evidence{scroll-margin:100px;border-left:4px solid #007661}#evidence a{color:#195ba1;font-size:14px}.jcBox summary{cursor:pointer;font-weight:600}.jcBox p{margin-top:8px}.jcTools{display:flex;gap:8px;flex-wrap:wrap}#jcMode{background:#10396c;color:white}.tabs[hidden]{display:none}@media(max-width:650px){.jcFacts{grid-template-columns:1fr}.jcBox,#evidence{padding:12px}.jcTools{width:100%}.jcTools select{flex:1;min-width:0}}
.sections,.switch{display:flex;gap:6px;flex-wrap:wrap}.sections{margin-bottom:22px;border-bottom:1px solid #dce6f4;padding-bottom:10px}.sections a{font-size:14px;text-align:center;font-weight:600;text-decoration:none;color:#365781;padding:9px 14px;border-radius:9px}.sections a[aria-current=page],.switch button[aria-pressed=true]{background:#10396c;color:white}.sections a:hover{box-shadow:inset 0 0 0 1px #9bb9dc}.intro{margin:14px 0}.stocklist{border-radius:15px;overflow:hidden;background:white;border:1px solid #dbe5f0}.stock+.stock{border-top:1px solid #e5edf6}.stock summary{display:grid;grid-template-columns:30px 2.4fr 42px 1fr 1fr 1.3fr;align-items:center;gap:10px;cursor:pointer;padding:13px 18px;font-size:14px}.stock summary:hover,.stock[open] summary{background:#edf5ff}.stock small{display:block;font-weight:400}.num{color:#2267ab;font-size:16px}.stat{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.stat:last-child:before{content:'＋ ';color:#137761}.stock[open] .stat:last-child:before{content:'− '}.notes{padding:0 20px 20px}.notes p{margin-bottom:8px}.notes a,.jcBox a{font-size:13px;color:#18528e}.notes .row{margin-top:14px}@media(max-width:760px){.sections{display:grid;grid-template-columns:1fr 1fr}.sections a,.switch button{font-size:13px;padding:9px 6px}.stock summary{grid-template-columns:1fr 1fr 1.3fr;padding:12px;gap:6px;font-size:13px}.stock summary span:nth-child(2){grid-column:1/3;grid-row:1}.stock .pill{justify-self:end}.num{display:none}.stat{text-align:left}.stock small{font-size:11px}}
.switch a{font-size:14px;font-weight:600;text-decoration:none;border:1px solid #dae5f6;padding:9px 14px;border-radius:10px;background:white;color:#16457b}.switch a[aria-current=true]{background:#10396c;color:white}.legend{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:15px 0}.legend div{padding:10px;background:white;border-radius:10px;border-top:3px solid #88a8d3;font-size:13px}.legend small{display:block}.legend div:nth-child(3),.j3{background:#dcf6ec;color:#00624a;border-color:#118262}.j5{background:#fdf1de;color:#92500c}.pickrow{display:grid;grid-template-columns:46px minmax(0,1fr);align-items:start}.pickrow+.pickrow{border-top:1px solid #e0e9f5}.star{border:0;font-size:24px;padding:13px 0}.star[aria-pressed=true]{color:#ae6700}.stock summary{grid-template-columns:24px 2fr .64fr 1.15fr 1fr .6fr;padding:14px 10px}.stock summary span:nth-child(2){grid-column:auto;grid-row:auto}.stock summary span{min-width:0}.stock summary small{margin-top:3px}.notes{min-width:0;overflow-wrap:anywhere}.notes table{border-collapse:collapse;width:100%;font-size:13px;white-space:nowrap}.notes td,.notes th{text-align:right;padding:8px;border-bottom:1px solid #deebf6}.notes td:first-child,.notes th:first-child{text-align:left}.notes .jcScroll{max-width:100%}#notice{margin:12px;color:#8a4a00}.stock summary::-webkit-details-marker{display:none}@media(max-width:780px){.legend{grid-template-columns:repeat(2,1fr)}.legend div:nth-child(3){grid-column:1/-1}.pickrow{grid-template-columns:33px minmax(0,1fr)}.stock summary{grid-template-columns:.7fr 1.25fr 1fr;gap:11px 4px}.stock summary span:nth-child(2){grid-column:1/3;grid-row:1}.stock summary span:last-child{grid-row:1;grid-column:3;text-align:right}.num{display:none}.notes{padding:0 8px 15px}.stock summary .pill{padding:3px 5px}.switch a{font-size:12px;padding:8px}.jcBody{min-width:730px}.jcColumns h3{font-size:12px}}.jcItem.companyLabel{display:flex;flex-direction:column;align-items:center;gap:4px;line-height:1.3;padding:9px 4px;overflow-wrap:anywhere}.companyLabel small{font-size:11px;letter-spacing:.55px;color:inherit;opacity:.85}.companyLabel strong{font-size:13px}#evidence h2 .pill{display:inline-block;vertical-align:middle}
.wv,.wmetrics{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0}.wv button,.wv select,.wscroll input,#wtime{font:inherit;border:1px solid #cadbec;border-radius:9px;padding:8px;background:white;color:#163b68}.wv button[aria-pressed=true],.wv button:last-child:nth-child(3){background:#143f70;color:white}.wlist article{border:1px solid #dae6ef;border-radius:14px;background:white;margin:10px 0;padding:16px}.wlist small{display:block;color:#516784;margin:6px 0}.wlist summary,.wv button,.wstar,.lead summary{cursor:pointer}.wstar{float:right;border:0;background:none;font-size:23px;color:#a06700}.wmetrics{font-size:14px;gap:8px 20px;font-variant-numeric:tabular-nums;margin-bottom:0}.wmetrics strong{background:#e7efff;color:#214c88;border-radius:8px;padding:5px 9px}.wlist p,.lead details p{font-size:14px;line-height:1.6}.wscroll{overflow:auto;margin:16px 0}.wscroll td,.wscroll th{padding:6px;text-align:left}.wscroll input{width:98px}.sd{display:grid;gap:16px;font-variant-numeric:tabular-nums}.sd section,.sh{background:white;border:1px solid #dae4f1;padding:18px;border-radius:16px;min-width:0}.sd .sh{background:#102e55;color:white;padding:24px}.sd .sh p,.sh .key,.sh small{color:#c0d6ef}.sh h2{font-size:clamp(23px,4vw,33px);color:white;margin:10px 0}.sd p{font-size:14px;line-height:1.55;margin:8px 0}.sd progress{width:100%;height:9px;accent-color:#169887}.sm{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:12px}.sd small{display:block;font-size:12px;margin:4px 0}.sm b{font-size:19px}.se,.sb{display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin:12px 0}.sb{align-items:center;font-size:14px}.sb b{min-width:165px}.sb progress{flex:1;min-width:55px}.se label{font-size:12px;flex:1;min-width:118px}.sd select,.sd input{display:block;max-width:100%;margin-top:5px;padding:9px;border:1px solid #cfddeb;border-radius:8px;background:#f8fbff;color:#183758;font:inherit;font-size:14px}.sd input[type=checkbox]{width:auto;display:inline;margin-right:6px}.sd button{border:0;background:#174879;color:white;border-radius:8px;cursor:pointer;padding:11px}.sd [data-op=exit]{background:#9a3f39}.sd strong{color:#95411f}.sd details{border-top:1px solid #e4ebf4;margin-top:12px}.sd summary{display:grid;grid-template-columns:2fr .85fr 1fr 1fr 1fr 1fr;align-items:center;gap:8px;font-size:14px;cursor:pointer;padding:12px 0 4px}.sd summary b:only-child{grid-column:1/-1}.sd em{background:#edf4fc;border-radius:8px;color:#254979;padding:8px;font-style:normal;text-align:center}.sd summary span small{color:#5c7089}@media(max-width:820px){.sd summary,.sm{grid-template-columns:1fr 1fr}.sd section,.sd .sh{padding:12px}.sd summary span{overflow-wrap:anywhere}}.sd select{width:auto}.sd .se input[type=number]{width:100%}.sd .se label{min-width:120px}.sd summary{list-style:none}.sd details>summary:only-child{display:block}.sd .se select{width:100%}.hct{width:100%;white-space:nowrap;font-variant-numeric:tabular-nums}.hct td,.hct th{padding:7px;text-align:right}.hct td:first-child,.hct th:first-child{text-align:left}.hcTag{margin:10px 0 5px;padding:9px 12px;border-radius:9px;font-weight:650;font-size:14px}.hcChecks{display:flex;flex-wrap:wrap;gap:6px}.hcChecks span{border-radius:7px;padding:7px;font-size:13px}.hcUp{background:#daf6ea;color:#09593a}.hcWatch{background:#fff0cf;color:#805200}.jcBox summary{cursor:pointer}.jcBox .jcScroll{max-width:100%;overflow:auto}.sd .satLists summary{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:14px 0;justify-content:space-between}.satLists summary:before{content:'▸';color:#176457}.satLists details[open]>summary:before{content:'▾'}.satLists summary b{flex:1;white-space:nowrap}.satLists summary small{color:#506984}.satLists details[open]>summary{color:#046651}.satLists .jcScroll{overflow-x:auto}.satLists .jcBox{margin:0;border:none;padding:0}.satLists .hct button{padding:7px 10px}.satLists .hct{font-size:14px}.curveFilter{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}.curveFilter button{border:1px solid #c4d5e7;border-radius:10px;background:white;padding:10px 13px;font:inherit;font-size:14px;color:#19426d;cursor:pointer}.curveFilter button[aria-pressed=true]{background:#10396c;color:white;border-color:#10396c}.curveFilter button:hover{box-shadow:0 0 0 2px #8bb6d9}@media(max-width:640px){.curveFilter{display:grid;grid-template-columns:1fr 1fr}.curveFilter button{padding:9px 4px;font-size:12px}}nav.curveFilter{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));padding:7px;gap:4px;border-radius:15px;background:#081f40;margin:14px 0}
nav.curveFilter button,nav.curveFilter button[aria-pressed=true]{width:100%;height:auto;display:block;margin:0;overflow-wrap:anywhere;background:#102f55;color:#fff;border:1px solid #2e4a6c;padding:12px 5px;font-weight:650;line-height:1.45;min-width:0}
nav.curveFilter button small{color:#fff;display:block;font-weight:400;font-size:13px;margin:1px 0 0}
nav.curveFilter button:hover,nav.curveFilter button:focus-visible{background:#1f4979;outline:2px solid #b3e3ff;outline-offset:-2px}
nav.curveFilter button[aria-pressed=true]{background:#184675;border-color:#71d9d1;box-shadow:inset 0 -3px #71d9d1;color:#fff}
@media(max-width:900px){nav.curveFilter{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:510px){nav.curveFilter{grid-template-columns:1fr 1fr}nav.curveFilter button{padding:7px 2px;font-size:14px}}
.coreBadge{background:#dceaff;color:#123e77;display:inline-block;font:700 10px/1.6 system-ui;letter-spacing:.06em;padding:1px 6px;border-radius:6px;margin:3px;vertical-align:middle}.coreRow{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:10px 0}.coreRow button{background:white;color:#102f55;font:600 14px system-ui;border:1px solid #7996b7;border-radius:9px;padding:9px 14px;cursor:pointer}.coreRow button[aria-pressed=true]{background:#123969;color:white}.ipoTitle{margin:24px 0 12px;font-size:19px}.ipoView small,.ipoView .sub{color:#516b84;font-size:13px}.ipoView a{color:#17568d;font-weight:650}.ipoView h1,.ipoView h2,.ipoView h3,.ipoView p{margin:0}.ipoView h1{font-size:29px;letter-spacing:-.8px}.ipoView h2{font-size:23px;letter-spacing:-.5px}.ipoView button,.ipoView input,.ipoView textarea{font:inherit;color:inherit;border:1px solid #c8d6e4;border-radius:9px;padding:10px 15px;background:white}.ipoView button{cursor:pointer;font-weight:600}.ipoView button:hover{border-color:#168878}.ipoView button:focus-visible,.ipoView a:focus-visible,.ipoView input:focus-visible{outline:3px solid #e3a536}.ipoView main{padding:24px 0 60px}.ipoView .hero{border-radius:18px;padding:24px;background:linear-gradient(115deg,#092344,#123f69);color:white;margin-bottom:26px}.ipoView .hero a{color:#bbf4e8}.ipoView .hero p{color:#d9e6f5;margin:4px 0 15px}.ipoView .hero input{width:100%;color:#132f51;background:white;padding:13px 16px;font-size:16px}.ipoView .reportGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:13px}.ipoView .reportGrid button{background:#ffffff0b;border:1px solid #63809e;color:white;text-align:left;padding:14px}.ipoView .reportGrid button:hover,.ipoView .reportGrid button[aria-pressed=true]{background:#e2f8f2;color:#0c5148;border-color:#7edbc2}.ipoView .reportGrid span{font-size:12px;display:block;font-weight:400;margin-top:3px}.ipoView .pill,.ipoView .flag{font-weight:700;font-size:12px;padding:5px 10px;border-radius:7px;background:#e1f5ee;color:#086451}.ipoView .flag{background:#fff1d5;color:#754800}.ipoView .criteria{margin:13px 0;background:white;border:1px solid #dce5ef;border-radius:11px;padding:14px 17px}.ipoView summary{cursor:pointer;font-weight:650}.ipoView summary:after{content:'＋';margin-left:auto}.ipoView details[open] summary:after{content:'−'}.ipoView .criteria p{font-size:14px;margin-top:10px}.ipoView .ipoFilters{display:flex;gap:5px;border-radius:12px;padding:6px;background:#0b284b;margin:12px 0 17px}.ipoView .ipoFilters button{flex:1;background:#113459;color:white;border:1px solid transparent;font-size:14px;padding:10px 3px}.ipoView .ipoFilters button[aria-pressed=true],.ipoView .ipoFilters button:hover{background:#20527e;border-color:#70d6c1;box-shadow:inset 0 -3px #70d6c1}.ipoView .ipoFilters b{margin-left:6px;color:#bce6f4}.ipoView .ipoCard{background:white;border:1px solid #dce5ef;border-radius:13px;padding:17px;margin:10px 0}.ipoView .line{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;align-items:center;gap:10px}.ipoView .metric b{display:block;font-size:20px}.ipoView .metric small{display:block}.ipoView .ipoCard details{border-top:1px solid #e5ecf3;margin-top:14px;padding-top:10px;font-size:14px}.ipoView .ipoCard summary{color:#225681}.ipoView .evidence{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:14px 0}.ipoView .evidence div{display:flex;justify-content:space-between;border-bottom:1px solid #e1e9f3;padding:5px 0}.ipoView .yes{color:#076453}.ipoView .wait{color:#886015}.ipoView .go{background:#0e416f;color:white;font-size:14px}.ipoView .box{margin-top:15px;background:white;color:#103454;border-radius:12px;padding:15px}.ipoView .box a{color:#17568d}.ipoView .box textarea{width:100%;margin:8px 0;height:85px}.ipoView .box small{display:block}.ipoView .box button{font-size:13px}.ipoView footer{color:#5b6f82;font-size:13px;margin-top:16px}
@media(max-width:820px){.ipoView .reportGrid,.ipoView .evidence{grid-template-columns:1fr 1fr}.ipoView .line,.ipoView .ipoFilters{display:grid;grid-template-columns:repeat(3,1fr)}.ipoView .line>div:first-child,.ipoView .line>button{grid-column:1/-1}.ipoView .hero{padding:17px}.ipoView .reportGrid button{padding:10px;font-size:14px}.ipoView .ipoFilters button{font-size:12px}.ipoView .metric small{font-size:11px}.ipoView .evidence{grid-template-columns:1fr}.ipoView h1{font-size:24px}.ipoView .criteria summary{display:block}.ipoView .criteria summary:after{float:right}.ipoView .ipoFilters b{margin-left:3px}}
.ipoView .reportGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:13px}.ipoView .row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ipoView .hero h2{color:white}.ipoView .hero input{display:block;height:auto}.ipoView .box[hidden]{display:none}.ipoView .box a{color:#17568d}.ipoView .box textarea{font-size:14px}.ipoView .evidence div{gap:12px}.ipoView .evidence strong{white-space:nowrap}.ipoView .proof{line-height:1.6;margin:12px 0}.ipoView .ipoFilters{flex-wrap:wrap}.ipoView .ipoFilters button{min-width:0}.ipoView .ipoCard h3{margin-top:6px}@media(max-width:820px){.ipoView .reportGrid{grid-template-columns:1fr 1fr}}@media(max-width:520px){.ipoView .ipoFilters{grid-template-columns:1fr 1fr}.ipoView .evidence div{flex-wrap:wrap}.ipoView .hero{padding:14px}.ipoView .reportGrid button{padding:10px 7px}}.ipoView summary{display:flex;justify-content:space-between;gap:12px}.ipoView .evidence small{display:block;margin:3px 0 10px}.ipoView .hero h2{font-size:26px}
.sun{--ink:#163765;--sea:#087866;color:var(--ink);margin:18px 0}
.sunBar,.sunGrid,.sunStats,.sunFilter,.sunLegend{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.sunBar{justify-content:space-between;margin-bottom:16px}
.sun h2,.sun h3{margin:0 0 6px}
.sun small,.sun label{display:block;color:#506684;font-size:13px;line-height:1.55}
.sun button,.sun select,.sun input{font:inherit;font-size:14px;border:1px solid #d1deec;border-radius:9px;padding:9px 12px;background:white;color:var(--ink);min-width:0}
.sun button{cursor:pointer;font-weight:600}
.sun button:hover{border-color:#087866}
.sun button[aria-pressed=true]{background:#143d78;color:white}
.sunStats,.sunGrid{display:grid;grid-template-columns:repeat(3,1fr);align-items:stretch;margin:12px 0}
.sunGrid{grid-template-columns:repeat(2,minmax(0,1fr))}
.sunCard,.sunStats button{background:white;border:1px solid #dce6f4;padding:18px;border-radius:15px;text-align:left;box-shadow:0 3px 12px #19385c06}
.sunStats b{display:block;font-size:30px;margin:5px 0;color:var(--sea)}
.sunStats button[aria-pressed=true] b{color:white}
.sunTrack{display:flex;height:10px;overflow:hidden;border-radius:6px;margin:16px 0}
.sunLegend{gap:8px 14px}
.sunLegend button,.sun td button{border:none;padding:3px 0;font-size:13px;text-align:left;background:transparent}
.sunLegend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
.sunFilter{align-items:end;margin:14px 0}
.sunFilter label{flex:1 1 125px;min-width:0}
.sunFilter label:nth-child(3){flex-grow:1.65}
.sunFilter label.range{flex:0 1 82px}
.sunFilter input,.sunFilter select{display:block;width:100%;height:40px;margin-top:4px;box-sizing:border-box}
.sunTable{overflow:auto;max-height:68vh}
.sun table{width:100%;min-width:880px;border-collapse:collapse;font-size:14px}
.sun th,.sun td{padding:13px 10px;text-align:left;border-bottom:1px solid #e3ebf4}
.sun th{position:sticky;top:0;background:#edf4fc;z-index:1}
.sun td:first-child{max-width:200px}
.sun tr:hover{background:#f6fafc}
.sun td a,.sun td button{color:#155999;white-space:nowrap}
.sun td a{display:block;font-size:13px}
.sunPill{display:inline-block;background:#e3f5f0;color:#056555;border-radius:7px;padding:4px 9px;font-weight:700}
@media(max-width:700px){.sunGrid{grid-template-columns:1fr}.sunCard,.sunStats button{padding:10px}.sunStats{gap:5px}.sunStats b{font-size:23px}.sunStats small{font-size:11px}.sunBar{gap:8px}}
</style></head>
<body>
<header><nav aria-label="Main">
<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect fill="#0d3677" width="36" height="36" rx="10"/><path d="M18 7Q22.5 11 18 15Q13.5 11 18 7Z" fill="white"/><path d="M18 29Q13.5 25 18 21Q22.5 25 18 29Z" fill="white"/><path d="M7 18Q11 13.5 15 18Q11 22.5 7 18Z" fill="white"/><path d="M29 18Q25 22.5 21 18Q25 13.5 29 18Z" fill="white"/><circle cx="18" cy="18" r="3.2" fill="white"/></svg>
<a class="brand" href="#">${name}<span class="tagline"> — ${tagline}</span><span class="philosophy">Today’s satellite, tomorrow’s core.</span></a>
<button type="button" aria-label="Search" aria-expanded="false" aria-controls="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
</nav>
<form id="search" role="search" hidden>
<input type="search" autocomplete="off" aria-label="Search Dhanvarsha" placeholder="Search all themes and companies…">
<output aria-live="polite"></output>
</form></header>
<main><div class="top"><div><div class="key">Sunrise sectors · Quarterly review</div><h1>Sector research</h1></div><div class="jcTools"><select aria-label="Financial quarter"><option>Q1 · Apr–Jun 2026</option><option>Q2 · Jul–Sep 2026</option><option>Q3 · Oct–Dec 2026</option><option selected>Q4 · Jan–Mar 2027</option></select></div></div><div class="sections" role="navigation" aria-label="Research pages"><a href="#">Sector cards</a><a href="#jcurve">J-curve</a><a href="#ipo">IPO Watchlist</a><a href="#sunrise">Sunrise Watchlist</a><a href="#satellite">Satellite Portfolio</a></div><div class="tabs"></div><section id="panel"></section><footer>Research priorities · Company inclusion does not establish production volumes, valuation or price strength.</footer></main>
<script>
const $=s=>document.querySelector(s),panel=$('#panel'),tabs=$('.tabs'),q=$('select'),form=$('form'),input=$('input'),toggle=$('nav button');
const historyRows=${JSON.stringify(history).replaceAll('<','\\u003c')};
const pvmWeeks=${JSON.stringify(weeks).replaceAll('<','\\u003c')};
const coreLookup=new Set(${JSON.stringify([...new Set(history.flatMap(b=>b.rows.flatMap(r=>r[4].map(c=>c[0]))).concat(weeks.flatMap(w=>w.rows.map(r=>r.t))).filter(isCore))])});
const isCore=t=>coreLookup.has(t);
const coreTag=t=>isCore(t)?'<span class="coreBadge">CORE</span>':'';
let hideCore=false;
try{hideCore=localStorage.getItem('dv.hideCore')==='1'}catch{}
function flipCore(){hideCore=!hideCore;try{localStorage.setItem('dv.hideCore',hideCore?'1':'0')}catch{}companyPick='';draw()}
const coreControl=()=>'<div class="coreRow"><button aria-pressed="'+hideCore+'" onclick="flipCore()">'+(hideCore?'✓ Hide Core':'Hide Core')+'</button><small>'+(hideCore?'Non-Core companies only':'Core companies contribute to sector signals')+' · Satellite shortlists always exclude Core</small></div>';
const book=[null,null,null,...historyRows];
q.length=3;
historyRows.forEach(r=>q.add(new Option(r.label,r.id)));
q.selectedIndex=book.length-1;

const link=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>';
const matches=s=>s.toLowerCase().includes(input.value.trim().toLowerCase());
let ipoGroup=-1,ipoName='';
const sunriseIssues=[{
 name:'Razorpay Software',sector:1,industry:'Online merchant payments',filing:'Updated draft · 3 Dec 2026',start:'',end:'',status:'draft',
 rate:17,range:'17–19%',period:'FY26–31',years:5,signals:[1,1,0,1,1,0],forces:[4,3,4,4,2],
 thesis:'India’s online merchant payment value through aggregators and gateways is forecast to grow 17–19% annually. This is transaction value, not a forecast of company revenue. Annual transacting merchants rose from 275,320 to 364,230 in FY26.',
 markers:['Checkout prefills address and payment data.','IndClues reported fewer returns to origin after adopting Magic Checkout. This is one issuer-published case.','Authorisation allows operation. No new regulatory tailwind counted.','India’s largest online aggregator and gateway by FY26 transaction value per Redseer.','India B2B gross profit rose from ₹1,234 crore to ₹1,498 crore in FY26.','No incremental capital return assumed.'],
 defence:['RBI authorisation and integration at scale raise entry costs.','Multiple payment modes provide options, but banks and networks still control the rails.','Over 364,000 active merchants and integrated checkout reduce reliance on any single buyer. Large merchants can negotiate.','Replacing checkout, payment routing and reconciliation with direct integrations requires substantial work.','Competing gateways and multi-provider routing pressure pricing.'],
 risk:'The group has reported losses and negative operating cash flows. Recheck merchant retention, fees and cash generation before evaluating the offer price.',
 filingUrl:'https://www.sebi.gov.in/filings/public-issues/dec-2026/razorpay-software-limited-udrhp-i_83084.html',forecast:'https://razorpay.com/investor-relations/documents/Industryreportrazorpay.pdf#page=17',evidence:'https://www.sebi.gov.in/sebi_data/commondocs/dec-2026/Razorpay%20Software%20Limited-p_p.pdf#page=10',customer:'https://razorpay.com/assets/case-studies/pdf/Razorpay_-_IndClues_Case_Study.pdf#page=3'
},{"name":"INOX Air Products","sector":0,"industry":"Industrial gases","filing":"DRHP addendum · 17 Dec 2026","start":"","end":"","status":"draft","rate":9,"range":"9–12%","period":"India · FY26–32","years":6,"exception":"On-site contracts typically run 15–20 years. About 29% of FY26 revenue generated 47% of EBITDA.","signals":[1,1,0,1,1,1],"forces":[5,3,4,4,2],"thesis":"The Indian industrial gas market is growing more slowly than our preferred threshold. Fixed charges and minimum purchase obligations protect earnings on contracted sites. That protection does not extend to all merchant sales.","markers":["Automated cryogenic separation at Tata Steel in Ludhiana.","Pipeline delivery can reduce the cost of meeting peak demand. Customer savings are not quantified.","No new regulatory benefit counted.","CRISIL estimates 22.4% domestic market share in FY26.","On-site contracts contributed about 47% of FY26 EBITDA.","A 280 tonne per day unit began operating at Ludhiana in April 2026."],"defence":["Capital requirements and uninterrupted supply standards deter entrants.","Inflation adjustments partly offset input risk. Power costs remain material.","Fixed charges and minimum volumes reduce buyer leverage at on-site plants.","A dedicated pipeline is hard to replace with truck deliveries at continuous high volumes.","Merchant gases face strong price competition."],"risk":"Monitor electricity costs, merchant pricing and reliance on steel customers. Check valuation once a price band is published.","filingUrl":"https://www.sebi.gov.in/filings/public-issues/dec-2026/inox-air-products-limited-addendum-to-drhp_106339.html","forecast":"https://inoxairproducts.com/wp-content/uploads/2026/09/Abridged-DRHP.pdf#page=4","evidence":"https://www.crisilratings.com/mnt/winshare/Ratings/RatingList/RatingDocs/InoxAirProductsLimited_December%2015_%202026_RR_409563.html","customer":"https://inoxairproducts.com/airproductsnews/inoxap-commissions-a-280-tpd-asu-at-tata-steels-ludhiana-facility/","additional":"https://inoxairproducts.com/gases/supply-modes/pipeline-supply/"},
{"name":"Aragen Life Sciences","sector":2,"industry":"Contract drug research and manufacturing","filing":"DRHP published · 1 Sep 2026","start":"","end":"","status":"draft","rate":8.41,"range":"8.41%","period":"Global · 2025–30","years":5,"exception":"Repeat customers generated 95% of FY26 revenue. Aragen served 591 customers, including 16 of the top 20 pharma companies.","signals":[1,1,0,1,1,0],"forces":[4,4,3,4,2],"thesis":"The global pharmaceutical contract research, development and manufacturing forecast is below 15%. Aragen combines discovery work with manufacturing, giving it an opportunity to retain projects as they progress. Repeat sales are not guaranteed orders.","markers":["Aragen reports delivering 54 cell lines since FY19.","In one project, a new synthesis route and local sourcing reduced customer costs.","No incremental regulatory advantage counted.","US biologics research complements Indian GMP manufacturing.","Existing customers generated 95% of FY26 revenue.","No incremental return from new capacity assumed."],"defence":["Specialist laboratories and regulated manufacturing take time to replicate.","Aragen reported 81% domestic sourcing in its supply-chain review and demonstrated alternative synthesis routes.","A broad customer base helps, but global pharmaceutical buyers can negotiate.","Moving validated processes requires technology transfer and requalification.","Other contract research and manufacturing firms compete for each new programme."],"risk":"Monitor customer concentration, project cancellations and returns on capacity expansion. High repeat revenue does not establish pricing power.","filingUrl":"https://www.sebi.gov.in/filings/public-issues/sep-2026/aragen-life-sciences-limited-drhp_104157.html","forecast":"https://www.aragen.com/resource/frost-and-sullivan-industry-report.pdf#page=41","evidence":"https://www.citigroup.com/rcs/citigpa/storage/public/India/regulatory-disclosures/Aragen-life-sciences-limited-DRHP.pdf#page=163","customer":"https://www.aragen.com/news/navigating-the-future-building-a-de-risked-supply-chain/"}];
const sumI=a=>a.reduce((s,x)=>s+x,0);
function screenedIssues(rows,today){
 return rows.filter(r=>['draft','upcoming','open'].includes(r.status)&&(!r.end||r.end>=today)&&r.filingUrl&&r.forecast&&r.evidence&&Number.isFinite(r.rate)&&r.years>=3&&((r.rate>=15&&r.years<=5)||(r.exception&&r.customer&&sumI(r.signals)>=4))&&r.signals.length===6&&r.signals[1]&&r.signals[4]&&sumI(r.signals)>=3&&r.forces.length===5&&r.forces.every((x,i)=>x>=1&&x<=5&&r.defence[i])&&sumI(r.forces)>=17&&r.forces.filter(x=>x>=4).length>=3).sort((a,b)=>(a.start||'9999').localeCompare(b.start||'9999')||Number(!!a.exception)-Number(!!b.exception)||sumI(b.signals)-sumI(a.signals)||sumI(b.forces)-sumI(a.forces)||a.name.localeCompare(b.name)).slice(0,5)
}
const ipoReports=['Listing gains','Complete IPO analysis','Apply or reject?','Post-listing review'];
function ipoRequest(name,i){
 return 'Use IPO Analyzer India (ipo-analyzer) for '+JSON.stringify(name)+'. '+ipoReports[i]+'. '+['Assess demand, category-wise allotment odds, listing scenarios and exit risks.','Run all 15 sections and score the issue out of 90. Include valuation and the long-term investment case.','Give one decision, key risks, deadline and category guidance only if open.','Compare issue price, listing and current price, then assess entry or exit.'][i]+' Check issue status first. Start with SEBI, the latest DRHP, RHP and amendments. Cite dated sources, flag missing data and separate facts from estimates. Use a 24% five-year CAGR hurdle for long-term analysis.'
}
function ipoLaunch(i){
 const field=$('#issuer'),name=field.value.trim();
 if(!name){field.value='';field.focus();field.reportValidity();return}
 const request=ipoRequest(name,i);
 $('#promptText').value=request;$('#choice').textContent=ipoReports[i]+' · '+name;
 $('#handoff').hidden=false;$('#copy').textContent='Copy request';
 document.querySelectorAll('#modes button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
 window.open('https://chatgpt.com/?q='+encodeURIComponent(request),'_blank','noopener,noreferrer')
}
function ipoPick(k){
 ipoName=sunriseIssues[k].name;$('#issuer').value=ipoName;$('#issuer').oninput();$('#issuer').focus();window.scrollTo(0,0)
}
function drawIPO(){
 q.hidden=true;panel.oninput=null;
 panel.innerHTML='<div class="ipoView"><section class="hero" id="hero"><div class="row"><h2>IPO Analyzer India</h2><a href="https://ipo-analyzer-india.airydecor256.chatgpt.site" target="_blank" rel="noopener">Open IPO Analyzer ↗</a></div><p>Enter any issuer. Each report opens a new ChatGPT tab with your request.</p><input id="issuer" required aria-label="Company name" placeholder="Enter an IPO or company name" maxlength="130" autocomplete="off"><div class="reportGrid" id="modes"><button>Listing gains<span>Demand, allotment &amp; scenarios</span></button><button>Complete IPO analysis<span>Long-term case &amp; valuation</span></button><button>Apply or reject?<span>Decision, risks &amp; application</span></button><button>Post-listing review<span>Performance &amp; entry case</span></button></div><div id="handoff" class="box" hidden><b id="choice"></b><small>If ChatGPT opens without the request, copy it below and paste it into the chat.</small><textarea id="promptText" readonly aria-label="Analysis request"></textarea><div class="row"><button id="copy">Copy request</button><a href="https://ipo-analyzer-india.airydecor256.chatgpt.site" target="_blank" rel="noopener">Open IPO Analyzer ↗</a></div></div></section><div class="row"><div><h2>Sunrise IPO shortlist</h2><div class="sub">Up to five companies for further research. Selection is not an application recommendation.</div></div><span class="flag">Reviewed 2 Jan 2027 · Confirmed openings first</span></div><details class="criteria"><summary>Industry CAGR 15% preferred &nbsp; · &nbsp; Inflections ≥3/6 &nbsp; · &nbsp; Porter ≥17/25</summary><p><b>1. Industry growth.</b> Prefer 15% or higher industry CAGR over 3–5 years. A company with a documented advantage such as contracted earnings or repeat business can qualify with four confirmed signals and the same Porter test. Each forecast shows its own period.</p><p><b>2. Inflection.</b> Require at least three confirmed signals, including paid adoption and viable customer economics. Four or more receive priority. Unverified signals earn no credit.</p><p><b>3. Porter’s Five Forces.</b> Score each force from 1 (adverse) to 5 (defensible). Minimum of 17/25 with at least three forces scoring 4 or 5. All five need supporting evidence.</p><p>Require a public draft or offer document. Exclude withdrawn, closed and listed issues. Keep unverified companies out of the shortlist. Scores are research judgements. Dates shown are from the last review. Bid dates appear only after confirmation.</p></details><div class="ipoFilters" id="filters" aria-label="Sector filters"></div><div id="results"></div></div>';
 const field=$('#issuer');field.value=ipoName;
 field.oninput=()=>{ipoName=field.value;$('#handoff').hidden=true;document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',false))};
 document.querySelectorAll('#modes button').forEach((b,i)=>b.onclick=()=>ipoLaunch(i));
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#promptText').value);$('#copy').textContent='Copied'}catch{$('#promptText').select();$('#copy').textContent='Selected · press Ctrl/Cmd+C'}};
 const rows=screenedIssues(sunriseIssues,satDate());
 const filtered=i=>rows.filter(x=>i<0||x.sector===i);
 $('#filters').innerHTML=[-1,0,1,2,3,4].map(i=>'<button aria-pressed="'+(ipoGroup===i)+'" onclick="ipoGroup='+i+';drawIPO()">'+(groups[i]||'All sectors')+'<b>'+filtered(i).length+'</b></button>').join('');
 const labels=['Technology','Customer economics','Regulation','Execution capability','Paid adoption','Productive investment'],forces=['Entry barriers','Supplier defence','Buyer defence','Substitute defence','Rivalry defence'];
 const date=d=>new Date(d+'T00:00:00+05:30').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
 $('#results').innerHTML=filtered(ipoGroup).filter(r=>matches([r.name,r.industry,groups[r.sector]].join(' '))).map(r=>{
 const n=sumI(r.signals);
 return '<article class="ipoCard"><div class="line"><div><span class="pill">'+(r.exception?'Company exception':n>=4?'Priority review':'Qualified')+'</span><h3>'+r.name+'</h3><small>'+groups[r.sector]+' · '+r.industry+'</small></div><div class="metric"><b>'+r.range+'</b><small>Industry CAGR · '+r.period+'</small></div><div class="metric"><b>'+n+'/6</b><small>Inflections</small></div><div class="metric"><b>'+sumI(r.forces)+'/25</b><small>Porter score</small></div><button class="go" onclick="ipoPick('+sunriseIssues.indexOf(r)+')">Analyze ↑</button></div>'+(r.exception?'<p class="proof"><b>Why it stands out</b> · '+r.exception+'</p>':'')+'<p class="proof">'+r.filing+' &nbsp; · &nbsp; <b>'+(r.start?'Bidding · '+date(r.start)+(r.end?' – '+date(r.end):''):'Bid dates unconfirmed')+'</b></p><details><summary>Why it qualifies</summary><p class="proof">'+r.thesis+'</p><div class="evidence"><section><b>Six inflection signals</b>'+labels.map((l,i)=>'<div>'+l+(r.signals[i]?'<strong class="yes">Confirmed':'<strong class="wait">Unverified')+'</strong></div><small>'+r.markers[i]+'</small>').join('')+'</section><section><b>Porter’s Five Forces · higher is stronger</b>'+forces.map((l,i)=>'<div>'+l+'<strong>'+r.forces[i]+'/5</strong></div><small>'+r.defence[i]+'</small>').join('')+'</section></div><p class="proof"><b>Risk to review</b> · '+r.risk+'</p></details><div class="row">'+link(r.filingUrl,'SEBI filing')+link(r.forecast,'Market forecast')+link(r.evidence,'Operating figures')+link(r.customer,'Customer case')+(r.additional?link(r.additional,'Supply economics'):'')+'</div></article>'
 }).join('')||'<div class="ipoCard">No qualifying IPOs match this selection. You can research any company above.</div>'
}
const signed=n=>(n>0?'+':'')+n.toFixed(1);
let curve=location.hash==='#jcurve'||location.hash==='#company',pick=-1,focusOnly=false;
const paths=['','jcurve','company','ipo','sunrise','satellite'];
let dvPage=paths.includes(location.hash.slice(1))?location.hash.slice(1):'';
function route(target){
 if(target==='sunrise')wkTab=3;dvPage=target;curve=target==='jcurve'||target==='company';detail=pick=-1;focusOnly=false;input.value='';
 draw();window.scrollTo(0,0);
}
window.onhashchange=()=>route(paths.includes(location.hash.slice(1))?location.hash.slice(1):'');
function openTheme(i){group=quarters[q.selectedIndex][i][0];scope=group;input.value='';view(i)}
const groups=['Industrials','Financials','Healthcare','IT','Consumption'];
const quarters=book.map(x=>x?.rows||[]),reviews=book.map(x=>x?.reviews||{}),pipeline=book.map(x=>x?.ipos||[]);
const current=()=>book[q.selectedIndex];
let sources=[],starOnly=false,companyPick='',storageMessage='';
const labels=[['Formation','Approaching','Inflection','Scaling','Maturity'],['Loss','Recovery','Inflection','Sustained','Weakening']];
const notes=[['Capacity takes shape','Orders start','Adoption accelerates','Demand expands','Growth normalises'],['Loss or break-even','First gain or rebound','Profit growth accelerates','Two-quarter growth','Confirmed weakness']];
const stages=labels[0];
function categoryFilters(){
 const rows=current()?.rows||[];
 if(!rows.length)return '';
 return '<nav class="curveFilter" aria-label="J-curve category">'+[-1,0,1,2,3,4].map(n=>{
  const count=n<0?rows.length:rows.filter(r=>r[0]===n).length;
  const title=n<0?'All categories':groups[n];
  return '<button type="button" aria-pressed="'+(scope===n)+'" onclick="switchScope('+n+')">'+title+'<small>'+count+' themes</small></button>'
 }).join('')+'</nav>'
}
const modeNav=co=>categoryFilters()+'<div class="switch"><a href="#jcurve" aria-current="'+(!co)+'">Sector J-curve</a><a href="#company" aria-current="'+co+'">Company J-curve</a></div>';
const legend=co=>'<div class="legend">'+labels[co].map((l,i)=>'<div><b>J'+(i+1)+' · '+l+'</b><small>'+notes[co][i]+'</small></div>').join('')+'</div>';
const badge=n=>n?'<span class="pill j'+n+'">J'+n+'</span>':'—';
const pct=n=>n==null?'—':signed(n)+'%';
const starKey=()=> 'dv.picks.'+current().id;
function stars(){
 try{return [...new Set(JSON.parse(localStorage.getItem(starKey())||'[]').filter(t=>current().top.includes(t)))].slice(0,6)}
 catch{return []}
}
function starAt(i){
 const t=current().top[i],chosen=stars(),on=chosen.includes(t);
 if(!on&&chosen.length>=6){$('#notice').textContent='Six selected. Remove a star before adding another.';return}
 try{localStorage.setItem(starKey(),JSON.stringify(on?chosen.filter(x=>x!==t):chosen.concat(t)));storageMessage=''}
 catch{storageMessage='Browser storage unavailable. Selection was not saved.'}
 const opened=[...document.querySelectorAll('.stock[open]')].map(d=>d.id);
 draw();opened.forEach(id=>{const el=document.getElementById(id);if(el)el.open=true});
}
function transition(x,b=current()){
 const r=b.earnings[x.ticker],prev=book[book.indexOf(b)-1],prior=prev?.earnings[x.ticker];
 const before=prior?.marks[3][0]||r?.marks[2][0],now=r?.marks[3][0];
 return now?(before?badge(before)+' → ':'')+badge(now):'Review';
}
function detailHTML(x){
 const b=current(),t=x.ticker,r=b.earnings[t],p=x.consumer?['Mapped',x.consumer.role,x.consumer.financials]:b.proof[t],m=x.m;
 const url=x.url?x.url+'#quarters':'https://www.screener.in/company/'+encodeURIComponent(b.codes[t]||t)+'/'+(['MACPOWER','INVPRECQ','INDNIPPON','TATAELXSI','E2E'].includes(t)?'':'consolidated/')+'#quarters';
 const body=r?r.changes.map((c,j)=>{
  const old=b.history[t][j],now=b.history[t][j+4];
  const pair=k=>(old?.[k]??'—')+' → '+(now?.[k]??'—');
  return '<tr><td>'+b.months[j]+' → '+b.months[j+4]+'</td><td>'+pair(0)+'</td><td>'+pair(1)+'</td><td>'+pct(c?.sales)+'</td><td>'+(c&&c.op===null?'Loss base':pct(c?.op))+'</td><td>'+(c?signed(c.margin)+' pp':'—')+'</td><td>'+badge(r.marks[j][0])+'</td></tr>';
 }).join(''):'';
 return '<div class="notes"><div class="jcFacts"><p><b>'+x.theme+' · Sector J'+x.stage+'</b>'+x.scope+(x.quote?'<br>1 Jan · '+pct(x.quote[2])+' day · '+pct(x.quote[3])+' over 5 sessions · '+x.quote[4].toFixed(2)+'× volume · '+link('https://stockanalysis.com/quote/nse/'+t+'/history/','Price history'):'')+'</p><p><b>Participation · '+(p?.[0]||'Awaiting review')+'</b>'+(p?.[1]||'No company disclosure attached for this theme.')+' '+(p?link(p[2],'Evidence'):'')+'</p></div>'+
 (x.consumer?dailyBadges(x.consumer):'')+(r?'<div class="row"><h2>'+transition(x)+' &nbsp; '+r.marks[3][1]+'</h2><small>'+b.history[t].filter(Boolean).length+' / 8 quarters · ₹ crore</small></div>'+stageContext(b,t,r)+'<div class="jcScroll"><table><thead><tr><th>Same quarter</th><th>Sales</th><th>Operating profit</th><th>Sales YoY</th><th>Profit YoY</th><th>Margin Δ</th><th>Stage</th></tr></thead><tbody>'+body+'</tbody></table></div>':'')+
 (m?'<p>'+m.pass+' / 4 earnings checks · '+m.checks.map((ok,j)=>(ok?'✓ ':'× ')+['Sales','Operating profit','Margin','Two-quarter profit'][j]).join(' · ')+'</p>':'')+
 '<p>Company results may include other segments. Participation confirms exposure only. '+(r?.marks[3][0]===5?'Review weakening performance before considering an entry.':'')+'</p>'+
 '<div class="row">'+memberships(t).map(m=>'<button onclick="openTheme('+m.i+')">'+m.label+' →</button>').join('')+(!r?'Comparable quarterly history unavailable':link(url,'Quarterly results'))+(t==='MTARTECH'?link('https://mtar.in/wp-content/uploads/2026/10/MTAR-Presentation-Q2FY27.pdf#page=12','Issuer EBITDA'):'')+'</div></div>';
}
function memberships(t){
 return current().rows.map((row,i)=>row[4].some(c=>c[0]===t)?{i,label:groups[row[0]]+' · '+row[1]}:null).filter(Boolean)
}
function stageContext(b,t,r){
 if(!b.signalVersion)return '';
 const v=b.history[t],pair=[2,3,6,7].map(i=>v[i]);
 if(!pair.every(Boolean))return '<p>Two comparable quarters unavailable.</p>';
 const [a,c,d,e]=pair;
 const delta=k=>{const old=a[k]+c[k],now=d[k]+e[k];return old>0?pct(100*(now/old-1)):old+' → '+now+' cr'};
 return '<p><b>Latest two quarters vs last year</b> · Sales '+delta(0)+' · Operating profit '+delta(1)+(['GVT&D','POWERINDIA','ENRIN','NETWEB'].includes(t)?' · Standalone':'')+'</p>'
}
const rubric='<details class="jcBox"><summary>How we assign company stages · J1–J5</summary><p>Compare sales and operating profit with the same quarter last year. Combine the last two quarters for a second check. The sector stage measures adoption separately. Price, volume and rankings do not decide company stages.</p><p><b>J1 · Loss</b> Latest operating profit is zero or negative.</p><p><b>J2 · Recovery</b> Profit turns positive, the previous comparison had a loss or break-even, or sales and profit rise together without sustained confirmation.</p><p><b>J3 · Inflection</b> All eight quarters available. Sales and profit rise year over year in each of the last three quarters from positive profit bases. Profit growth accelerates twice and beats sales growth in the latest quarter. Margin expands in both recent quarters, most recently by at least 0.5 percentage points.</p><p><b>J4 · Sustained</b> Two-quarter sales and profit totals both rise. Either sales or profit grows in both quarters, or both grew together in the two preceding quarters. One dip can qualify. Slower positive growth alone does not mean deterioration.</p><p><b>J5 · Weakening</b> Profit fails to grow twice, both two-quarter totals stall without a joint rebound, or two-quarter profit and latest profit both fail to grow while the latest margin falls. Losses and recovery from a loss take precedence.</p><p>Mixed signals and missing comparisons stay under review. Prior stages use only the data available in that window. Figures are rounded and cover the whole business.</p></details>';
const legacyRules='<details class="jcBox"><summary>How eight quarters separate a jump from acceleration</summary><p>Compare four quarters with the same periods a year earlier. The arrows show the previous and latest report stages. Earlier marks are reconstructed from the available window. Profit growth is omitted when the base is zero or negative.</p><p>J1 is a proxy for investment and means non-positive operating profit. J2 flags a recovery or first gain. J3 requires a full window, three consecutive year-on-year gains in both sales and positive operating profit, two successive increases in the profit growth rate and expanding margins in both recent comparisons, latest by at least 0.5 percentage points. The previous stage uses the comparisons available at the time. J4 is repeated growth without that acceleration. J5 flags two slowdowns or stalled sales or profit. These are earnings signals, not proof of investment or maturity.</p><p>Confirmed means a direct product or service. Emerging means an order or qualification. Watch means current exposure is uncertain. Neither the earnings stage nor the evidence label changes the six-point ranking.</p></details>';
function pvmSignal(d,price,rv){
 const [fast,slow,g,l]=d.base,chg=price-d.c.at(-2);
 const avg=(v,n)=>v+2*(price-v)/(n+1);
 const e10=avg(fast,10),e21=avg(slow,21);
 const ratio=(a,b)=>a+b?100*a/(a+b):50;
 const r0=ratio(g,l),rsi=ratio(13*g+Math.max(0,chg),13*l+Math.max(0,-chg));
 const p=price>=.95*d.h&&price>e10&&e10>e21&&e10>fast&&e21>slow;
 return {e10,e21,r0,rsi,rv,ret:100*(price/d.c[0]-1),flags:[p,rv>=1.5,rsi>60&&rsi>r0]};
}
let wkTab=3,wkIndex=0;
function weeklyView(i){wkTab=i;input.value='';draw()}
const wkFmt=(v,s='')=>Number.isFinite(v)?v.toFixed(2)+s:'—';
const activeWeek=()=>pvmWeeks.filter(w=>w.quarter===current()?.id)[wkIndex]||pvmWeeks.find(w=>w.quarter===current()?.id);
function weeklyStars(){
 try{return JSON.parse(localStorage.getItem('dv.week.stars')||'[]').filter(t=>!isCore(t))}catch{return []}
}
function weeklyStar(t){if(isCore(t))return;
 const a=new Set(weeklyStars());
 if(a.has(t))a.delete(t);else if(a.size<6)a.add(t);else return alert('Six saved. Remove one star first.');
 localStorage.setItem('dv.week.stars',JSON.stringify([...a]));draw()
}
// Satellite simulator. Immutable weekly inputs stay in D1. Private paper fills stay on this device.
const satKey='dv.paper.v1',satWeek=pvmWeeks.find(w=>w.date==='2026-12-31');
const satRows=satWeek?.rows||[],satFind=t=>satRows.find(x=>x.t===t);
const satParent=t=>t==='MTARTECH'?'Defence':satMap(satFind(t).theme);
function satMap(s){
 for(const [key,title] of [['Defence','Defence'],['Bearings','Precision engineering'],['Castings','Precision engineering'],['Drive','Electric mobility'],['Gas','Gas infrastructure'],['PCB','Electronics'],['Semiconductor','Semiconductors'],['Cooling','Data centres'],['Storage','Energy storage']])if(s.includes(key))return title;
 return 'Other'
}
const satSum=(a,f)=>a.reduce((n,x)=>n+f(x),0),satUp=n=>Math.ceil(n*100-1e-7)/100;
const satCash=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
const satDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
const satGap=(d,b)=>(Date.parse(d)-Date.parse(b))/86400000;
function satFill(s,t,p,d,old,technical=0,fees=0,method=''){
 const qty=Math.floor(s.cap/100/p),n=(old?.n||0)+1,q=(old?.q||0)+qty,cost=(old?.cost||0)+qty*p;
 const floor=satUp((cost+fees-(n<=2?Math.min(4500,s.cap*.0009,cost*.09):0))/q);
 const sl=Math.max(old?.sl||0,floor,satUp(technical));
 return {t,n,q,cost,sl,fees,mark:p,last:p,date:d,anchor:Math.max(p,old?.anchor||0),stale:old?.stale||0,review:old?.review||d,method:old?.method||method,qty,floor}
}
function satSeed(cap){
 const s={cap,hold:[],log:[],market:null};
 for(const t of ['SANSERA','HARSHA','SEDEMAC']){
  const p=satFind(t).close,x=satFill(s,t,p,'2027-01-01');
  if(x.qty){s.hold.push(x);s.log.push('Demo T1 · '+t+' · '+x.q+' × '+satCash(p))}
 }
 return s
}
function satRead(){try{return JSON.parse(localStorage.getItem(satKey))||satSeed(5000000)}catch{return satSeed(5000000)}}
let sat=satWeek?satRead():null;
function satSave(s){
 try{
  if(satRaw!==localStorage.getItem(satKey))return alert('Another tab changed the portfolio. Reload before saving.');
  localStorage.setItem(satKey,JSON.stringify(s));satRaw=localStorage.getItem(satKey);
 }catch{return alert('Local storage unavailable. Changes were not saved.')}
 sat=s;draw()
}
let satRaw;try{satRaw=localStorage.getItem(satKey)}catch{}
const satCost=x=>x.cost,satRisk=x=>Math.max(0,x.cost+x.fees-x.q*x.sl);
const satAlloc=(s,parent)=>satSum(s.hold.filter(x=>!parent||satParent(x.t)===parent),satCost);
function satMarket(m){
 if(!m||m.date!==satDate())return 'Awaiting current data';
 if(!(m.close>m.ema&&m.ema>m.prev))return 'Down or mixed trend';
 return m.breadth>50?'Uptrend':'Weak breadth'
}
function satBlock(s,x,d,technical,pvm){
 if(isCore(x.t))return 'Core company · satellite additions disabled';
 const o=s.hold.find(h=>h.t===x.t),delta=x.cost-(o?.cost||0);
 if(satMarket(s.market)!=='Uptrend'||d!==s.market.date)return 'Market gate closed';
 if(new Date(d).getUTCDay()!==5)return 'Friday entries only';
 if(!pvm)return 'Confirm the refreshed PVM checks';
 if(!o&&s.hold.length>=10)return 'Ten positions already open';
 if(x.n>5)return 'Fully grown';
 if(o&&(satGap(d,o.date)<7||x.last<=o.last))return 'Wait a week and require a higher price';
 if(o&&o.review!==d)return 'Record this Friday’s holding review first';
 if(o&&o.stale>=5)return 'Resolve stagnation before adding';
 if(!o&&satSum(s.hold,z=>z.n)>=30)return 'Tranche limit';
 if(satSum(s.hold,z=>z.n)>=30||satSum(s.hold.filter(z=>satParent(z.t)===satParent(x.t)),z=>z.n)>=15)return 'Tranche limit';
 if(!x.qty||x.cost>s.cap*.05+.001)return 'Company limit or insufficient tranche';
 if(satAlloc(s)+delta>s.cap*.3+.001)return 'Satellite limit';
 if(satAlloc(s,satParent(x.t))+delta>s.cap*.15+.001)return 'Parent theme limit';
 if(!(technical>=x.floor&&technical<x.last&&x.sl<x.last))return 'Support must allow a stop from '+satCash(x.floor)+' to below entry';
 if(x.n>=4&&!x.method)return 'Select a trailing method';
 if(s.log.some(l=>l.startsWith(d+' · EXIT · '+x.t+' ·')))return 'No same-day re-entry';
 return ''
}
function satReview(x,d,p,trail,breakout,low){
 const y={...x,mark:p};
 if(low<=x.sl||p<=x.sl)return {exit:'Protective stop'};
 if(new Date(d).getUTCDay()===5&&d>x.review){
  y.stale=breakout&&p>x.anchor?0:x.stale+1;
  if(y.stale===0)y.anchor=p;
  y.review=d;
  if(y.stale>=6)return {exit:'Six stagnant reviews'};
  if(y.n>=4&&trail>0)y.sl=Math.max(x.sl,satUp(trail));
  if(p<=y.sl)return {exit:'Trailing stop'}
 }
 return y
}
const satNum=k=>Number($('#sd'+k).value),satVal=k=>$('#sd'+k).value;
function satInput(k,label,v='',kind='number'){
 return '<label>'+label+'<input id="sd'+k+'" type="'+kind+'" step="any" min="0" value="'+v+'"></label>'
}
function satSetMarket(){
 const m={date:satVal('day'),close:satNum('close'),ema:satNum('ema'),prev:satNum('prev'),breadth:satNum('breadth')};
 if(m.date!==satDate()||![m.close,m.ema,m.prev].every(v=>v>0&&Number.isFinite(v))||!satVal('breadth')||m.breadth<0||m.breadth>100)return alert('Enter today’s complete index and breadth readings.');
 satSave({...sat,market:m,log:[...sat.log,m.date+' · '+satMarket(m)+' · breadth '+m.breadth+'%']})
}
function satSector(){
 const theme=satVal('parent'),r=satNum('sector'),b=satNum('bench');
 if(!satVal('sector')||!satVal('bench')||!Number.isFinite(r-b)||Math.min(r,b)<-100)return alert('Supply both 4-week returns.');
 satSave({...sat,indices:{...sat.indices,[theme]:{r,b,date:satDate()}}})
}
function satReset(){
 const c=satNum('cap');
 if(!Number.isSafeInteger(c)||c<600000||c>1000000000)return alert('Enter whole rupees from 6 lakh to 100 crore.');
 if(confirm('Start a fresh three-stock demo at '+satCash(c)+'? This replaces the local paper history.'))satSave(satSeed(c))
}
function satAct(i,op){
 const d=satDate(),s=structuredClone(sat),x=s.hold[i],t=x?.t||satVal('ticker'),p=satNum('p'+i);
 const msg=$('#sdmsg'+i),fail=m=>{msg.textContent=m};
 if(!(p>0&&Number.isFinite(p)))return fail('Enter a valid paper price.');
 function exit(reason){
  if(!confirm(reason+' · Record a full paper exit of '+x.q+' '+t+' at '+satCash(p)+'?'))return;
  s.hold.splice(i,1);s.log.push(d+' · EXIT · '+t+' · '+reason+' · '+x.q+' × '+satCash(p)+' · Gross P&L '+satCash(x.q*p-x.cost));satSave(s)
 }
 if(op==='exit')return exit('Manual exit');
 if(op==='review'){
  const l=satNum('low'+i),v=satNum('trail'+i);
  if(!(l>0&&l<=p))return fail('Enter the lowest price since the last review, up to the current price.');
  const y=satReview(x,d,p,v,$('#sdbr'+i).checked,l);
  if(y.exit)return exit(y.exit);
  if(y.review!==x.review&&x.n>=4&&!(v>0))return fail('Enter the selected trailing level.');
  if(y.stale===5&&x.stale!==5&&confirm('Week five. Exit the entire holding now? Cancel records a hold through week six.'))return exit('Week five');
  s.hold[i]=y;s.log.push(d+' · Review · '+t+' · '+satCash(p)+' · SL '+satCash(y.sl)+' · stagnant '+y.stale);return satSave(s)
 }
 const tech=satNum('tech'+i),fees=satNum('fee'+i);
 if(!t||!Number.isFinite(fees)||fees<(x?.fees||0))return fail('Check symbol and costs.');
 const y=satFill(s,t,p,d,x,tech,fees,satVal('method'+i));
 const block=satBlock(s,y,d,tech,$('#sdpvm'+i).checked);
 if(block)return fail(block);
 if(!confirm(t+' · T'+y.n+' · '+y.qty+' × '+satCash(p)+' · common stop '+satCash(y.sl)+' · residual risk '+satCash(satRisk(y))+' · Save paper fill?'))return;
 if(x)s.hold[i]=y;else s.hold.push(y);
 s.log.push(d+' · T'+y.n+' · '+t+' · '+y.qty+' × '+satCash(p)+' · SL '+satCash(y.sl)+' · '+satParent(t));satSave(s)
}
function satEditor(i,x){
 const field=(id,label,v)=>satInput(id+i,label,v),check=(id,label)=>'<label class="tick"><input type="checkbox" id="sd'+id+i+'">'+label+'</label>',btn=(op,label)=>'<button data-op="'+op+'" onclick="satAct('+i+',this.dataset.op)">'+label+'</button>';
 const method=x?.method||'<label>Trail from T4<select id="sdmethod'+i+'"><option value="">Choose</option><option>Weekly EMA9</option><option>Weekly EMA11</option><option>ATR trail</option></select></label>';
 return '<div class="se">'+field('p','Paper price ₹')+(x?field('low','Low since review ₹')+(x.n>=4?field('trail',x.method+' level ₹'):'')+check('br','Confirmed breakout above last progress price')+btn('review','Review holding')+btn('exit','Exit 100%'):'')+'</div>'+(x?.n===5?'<p>Core review due · Keep trailing until transferred or exited.</p>':'<div class="se">'+field('tech',x?.n>=3?'Proposed trailing SL ₹':'Technical SL ₹')+field('fee','Total round-trip costs ₹',x?.fees||0)+(x?.method?'<input type="hidden" id="sdmethod'+i+'" value="'+method+'">':method)+check('pvm','Friday PVM confirmed at this price')+btn('buy',x?'Preview add':'Preview T1')+'</div>')+'<strong role="status" id="sdmsg'+i+'"></strong>'
}
// Research only. These lists never write to the simulator or its candidate pool.
const expandedLists=new Set();
function rememberList(d){if(d.open)expandedLists.add(d.id);else expandedLists.delete(d.id)}
function openSatelliteResearch(t,g){
 const i=book.findIndex(b=>b?.id===satWeek.quarter);
 if(i<0)return;
 q.selectedIndex=i;
 seeResearch('company',t,g);
}
function satelliteShortlists(){
 const b=book.find(x=>x?.id===satWeek.quarter);
 if(!b)return '';
 const industrial=b.industrialTop.map(t=>b.all.find(x=>x.ticker===t));
 const tech=(b.itCompanies||[]).filter(x=>!isCore(x.ticker)&&[2,3].includes(b.earnings[x.ticker]?.marks[3][0]))
   .sort((a,c)=>b.earnings[c.ticker].marks[3][0]-b.earnings[a.ticker].marks[3][0]||a.name.localeCompare(c.name));
 const groupList=(id,title,sub,body)=>'<details id="'+id+'" ontoggle="rememberList(this)" '+(expandedLists.has(id)?'open':'')+'><summary><b>'+title+'</b><small>'+sub+'</small></summary>'+body+'</details>';
 const stocks=(list,g)=>!list.length?'<p>No eligible companies this quarter.</p>':'<div class="jcScroll"><table class="hct"><thead><tr><th>Company</th><th>Micro-sector</th><th>Sector J</th><th>Company J</th>'+(g===0?'<th>Score</th>':'')+'</tr></thead><tbody>'+list.map((x,i)=>'<tr><td><button onclick="openSatelliteResearch(&quot;'+x.ticker+'&quot;,'+g+')">'+(g===0?'#'+(i+1)+' ':'')+companyName(x)+'</button></td><td>'+x.v[1]+'</td><td>'+badge(x.stage)+'</td><td>'+transition(x,b)+'</td>'+(g===0?'<td>'+x.score+'/6</td>':'')+'</tr>').join('')+'</tbody></table></div>';
 return '<section class="satLists"><h3>Sector shortlists</h3><p>'+b.label+' · Earnings through '+b.months[7]+'. Select a company to review its results. Core excluded from all shortlists and new entries. Existing paper holdings are preserved.</p>'+
 groupList('satIndustrials','Industrials · Top '+industrial.length,'Quarterly ranking',stocks(industrial,0))+
 (b.hcCompanies?groupList('satHealthcare','Healthcare · '+b.hcCompanies.filter(x=>x.rank&&!isCore(x.ticker)).length+' of Top 10','Price and volume · 1 Jan 2027',healthHead(b)):'')+
 groupList('satIT','IT · '+tech.length,'Company J2 or J3 only',stocks(tech,3))+(b.consumerCompanies?groupList('satConsumption','Consumption · '+b.consumerCompanies.filter(x=>!isCore(x.ticker)&&passesDaily(x.consumer)).length,'Daily PVM · 3 of 3',dailyList(b)):'')+'</section>';
}
function drawSatellite(){
 if(!sat){panel.textContent='Demo snapshot unavailable';return}
 const s=sat,h=s.hold,c=s.cap,a=satAlloc(s),f=satCash,m=s.market||{},gate=satMarket(m),open=gate==='Uptrend',used=satSum(h,x=>x.n);
 const metric=(k,v,w)=>'<div><small>'+k+'</small><b>'+v+'</b><small>'+w+'</small></div>';
 const themes=[...new Set(h.map(x=>satParent(x.t)))].sort();
 const rows=h.map((x,i)=>{
 const action=x.stale===5?'Exit decision':x.stale===4?'Review':x.n===5?'Core review due':x.n>=4?'Ride':'Hold';
 return '<details><summary><span><b>'+satFind(x.t).name+coreTag(x.t)+'</b><small>'+satParent(x.t)+' · '+x.t+'</small></span><span>T'+x.n+' / 5<small>'+x.q+' shares</small></span><span>'+f(x.cost)+'<small>Avg '+f(x.cost/x.q)+'</small></span><span>'+f(x.sl)+'<small>Common SL</small></span><span>'+f(satRisk(x))+'<small>Planned risk</small></span><em>'+action+' ▾</em></summary><p>Last mark '+f(x.mark)+' · Last weekly review '+x.review+' · '+x.stale+' stagnant weeks · Progress reference '+f(x.anchor)+' · Profit protected '+f(Math.max(0,(x.sl*x.q)-x.cost-x.fees))+' · Giveback to stop '+f(Math.max(0,x.mark-x.sl)*x.q)+'</p>'+satEditor(i,x)+'</details>'
 }).join('');
 const candidates=satRows.filter(r=>!isCore(r.t)&&!h.some(x=>x.t===r.t)).sort((a,b)=>a.name.localeCompare(b.name));
 panel.innerHTML='<div class="sd"><div class="sh"><div class="key">PAPER PORTFOLIO · '+f(c)+' BASE · '+satDate()+' IST</div><h2>'+f(c*.3-a)+' available</h2><p>'+f(a)+' invested at cost of '+f(c*.3)+' satellite budget</p><progress max="30" value="'+(100*a/c)+'"></progress><div class="sm">'+metric('Positions',h.length+' / 10',h.filter(x=>x.n===5).length+' of 6 fully grown')+metric('Tranches',used+' / 30',f(c*.01)+' per tranche')+metric('Planned capital risk',f(satSum(h,satRisk)),'Before gaps and slippage')+metric('Market gate',open?'Uptrend':'Paused',gate)+'</div></div>'+
 '<p>Demo seeded from 31 Dec 2026 closes for the 1 Jan Friday review. Simulated entries only. No live feed, broker orders or automatic stops. Changes stay in this browser.</p>'+
 satelliteShortlists()+
 '<section><h3>Market direction &amp; breadth</h3><p>'+(open?'Uptrend · Review existing winners first.':'New positions and adds paused. Reviews and exits remain available.')+' Manual readings · Nifty 500 above a rising 10-week EMA and breadth above 50% required.</p><div class="se">'+satInput('day','As of (IST)',m.date||satDate(),'date')+satInput('close','Nifty 500',m.close)+satInput('ema','10W EMA',m.ema)+satInput('prev','Prior 10W EMA',m.prev)+satInput('breadth','% above 50D SMA',m.breadth)+'<button onclick="satSetMarket()">Check market</button></div></section>'+
 '<section><h3>Parent themes · 15% ceiling each</h3>'+themes.map(t=>'<div class="sb"><b>'+t+'</b><progress max="15" value="'+(100*satAlloc(s,t)/c)+'"></progress><span>'+f(satAlloc(s,t))+' / '+f(.15*c)+'</span></div>').join('')+'<p>Related defence segments share one limit. MTAR is grouped with Defence for this demo. </p><details><summary><b>Theme index strength · manual</b></summary><p>Compare the same four weeks for a sector index (for example Nifty India Defence) and Nifty 500. Positive spreads highlight themes for individual stock review.</p><div class="se"><select id="sdparent" aria-label="Parent theme">'+[...new Set(satRows.map(r=>satParent(r.t)))].sort().map(t=>'<option>'+t+'</option>').join('')+'</select>'+satInput('sector','Index return %')+satInput('bench','Nifty 500 return %')+'<button onclick="satSector()">Compare</button></div>'+Object.entries(s.indices||{}).sort(([,x],[,y])=>y.r-y.b-x.r+x.b).map(([t,z])=>'<p>'+t+' · '+(z.r>z.b?'Leading':'Not leading')+' · '+(z.r-z.b).toFixed(2)+' pp · '+z.date+'</p>').join('')+'</details></section>'+
 '<section><h3>Holdings · review before adding</h3>'+rows+'<details><summary><b>＋ New paper position</b></summary><select id="sdticker" aria-label="New stock">'+candidates.map(r=>'<option value="'+r.t+'">'+r.name+' · '+satParent(r.t)+'</option>').join('')+'</select>'+satEditor(-1)+'</details></section>'+
 '<section><details><summary><b>Rules &amp; demo settings</b></summary><p>Friday only · One higher-priced tranche per stock per week. Check price, relative volume and momentum in Friday review before confirming. The demo uses whole shares and cash left over stays unused. Technical stops must fit the risk budget. T1 and T2 risk up to 9% of one tranche capped at ₹4,500 per company. T3 protects combined cost including entered charges. T4 and T5 use your supplied weekly EMA9, EMA11 or ATR stop, never below the prior stop or breakeven.</p><p>Record one completed review each Friday. A confirmed breakout above the last progress reference resets stagnation. Four stagnant reviews flag review, five prompt a decision, six trigger full exit. Missed observations are not inferred. A breached stop takes precedence. Use the simulated fill price for exits. Resetting replaces this browser’s demo.</p><div class="se">'+satInput('cap','Capital in rupees',c)+'<button onclick="satReset()">Reset demo</button></div></details><details><summary><b>Paper activity · '+s.log.length+'</b></summary>'+s.log.slice().reverse().map(l=>'<p>'+l+'</p>').join('')+'</details></section></div>'
}

function drawWeekly(rows){
 const w=activeWeek();if(!w)return drawSun(rows);
 const weeks=pvmWeeks.filter(v=>v.quarter===w.quarter);
 const head='<div class="wv">'+['J-curve watchlist','Thursday · '+w.top.length,'Friday review','PVM universe · '+w.rows.length].map((s,k)=>{const i=(k+3)%4;return '<button aria-pressed="'+(wkTab===i)+'" onclick="weeklyView('+i+')">'+s+'</button>'}).join('')+'</div>';
 if(wkTab===3){drawSun(rows);panel.insertAdjacentHTML('afterbegin',head);return}
 const a=w.rows.filter(x=>wkTab===2?!hideCore||!isCore(x.t):!isCore(x.t)).sort((a,b)=>(a.rank||99)-(b.rank||99)||a.t.localeCompare(b.t));
 const stamp=weeks.length===1?w.date:'<select aria-label="Week" onchange="wkIndex=this.selectedIndex;draw()">'+weeks.map(v=>'<option '+(v===w?'selected':'')+'>'+v.date+'</option>').join('')+'</select>';
 const banner=head+(wkTab===2?coreControl():'<p>Satellite screen · Core excluded</p>')+'<div class="lead"><div class="key">'+stamp+' · Thursday close · '+w.version+'</div>';
 if(wkTab===1){
 const dt=new Date(Date.parse(w.date)+86400000).toISOString().slice(0,10);
 panel.innerHTML=banner+'<h2>Friday · '+dt+' · 14:45–15:30 IST</h2><p>Manual review only. Enter a single time-matched snapshot for all qualifiers. Use cumulative weekly volume divided by its average at the same time over ten prior weeks. Add optional wildcards with a daily high more than 5% above Thursday close.</p><label>Snapshot time (IST) <input type="time" id="wtime" min="14:45" max="15:30"></label><div class="wscroll"><table><thead><tr><th>Symbol</th><th>Thu ₹</th><th>13W high</th><th>Price</th><th>Day high</th><th>RVOL ×</th></tr></thead><tbody id="wbody"></tbody></table></div><div class="wv"><select aria-label="Wildcard" id="wwild"><option value="">Choose wildcard</option>'+a.filter(x=>!x.rank&&x.rv).map(x=>'<option>'+x.t+'</option>').join('')+'</select><button onclick="addWild()">Add</button><button onclick="reviewWeek()">Check snapshot</button></div><p id="wresult">Pending · No live feed. Inputs clear when you leave this view.</p></div>';
 $('#wbody').innerHTML=a.filter(x=>x.rank).map(wRow).join('');
 panel.oninput=()=>{if($('#wresult'))$('#wresult').textContent='Pending · Recheck snapshot'};return}
 panel.oninput=null;
 const f=wkFmt,stars=weeklyStars();
 const list=a.filter(x=>(wkTab===2||x.rank)&&matches(x.name+' '+x.t+' '+x.theme));
 panel.innerHTML=banner+'<h2>'+w.top.length+' of '+a.filter(x=>!isCore(x.t)).length+' non-Core companies passed all three checks</h2><p>J2 and J3 themes plus reviewed exceptions · '+a.filter(x=>x.rv!=null).length+' full readings · '+a.filter(x=>x.rv==null).length+' partial. Ranked by 13-week return. Open a name for evidence.</p><details><summary>How the screen works</summary><p>Price within 5% of or above the prior 13-week high and above rising weekly EMA10 &gt; rising EMA21. Volume ≥ 1.5× the ten-week average for the first four sessions. Weekly Wilder RSI(14) above 60 and rising vs last week. Thursday is provisional. A dash means unavailable.</p><p>E1 sales growth and E2 additional operating profit compare Apr–Sep 2026 with Apr–Sep 2025. E3 estimates incremental ROIC from the change in after-tax EBIT divided by additional invested capital (equity + debt − liquid investments), only for capital growth ≥ 5%. Evidence does not affect rank.</p></details></div><div class="wlist">'+(list.map(x=>{
 const partial=x.rv==null;
 return '<article><button '+(isCore(x.t)?'hidden disabled':'')+' class="wstar" aria-label="Star '+x.t+'" aria-pressed="'+stars.includes(x.t)+'" onclick="weeklyStar(this.dataset.t)" data-t="'+x.t+'">'+(stars.includes(x.t)?'★':'☆')+'</button><details><summary><b>'+(x.rank?'#'+x.rank+' · ':'')+x.name+'</b> · '+x.t+'<small>'+x.theme+' · J'+x.stage+'</small><span class="wmetrics"><strong>'+(partial?'Partial':x.close>x.high?'Above high':x.close>=.95*x.high?'Near high':'Below range')+'</strong><span>₹'+f(x.close)+'</span><span>Vol '+f(x.rv,'×')+'</span><span>RSI '+f(x.rsi)+'</span><span>13W '+f(x.ret,'%')+'</span></span></summary><p>'+['Price','Volume','Momentum'].map((s,i)=>s+' '+(x.flags?.[i]==null?'—':x.flags[i]?'✓':'✕')).join(' · ')+'</p><p>'+(partial?'Incomplete window. Available price evidence only.':'Prior high ₹'+f(x.high)+' · EMA10 ₹'+f(x.e10)+' · EMA21 ₹'+f(x.e21)+' · Previous RSI '+f(x.r0)+' · Largest session '+f(x.peak,'%')+' of volume')+'</p><p>E1 sales '+f(x.e1,'%')+' · E2 operating profit Δ '+f(x.e2,' Cr')+' · E3 incremental ROIC '+f(x.prior,'%')+' → '+f(x.e3,'%')+' (FY25 → FY26)</p></details></article>'
 }).join('')||'No matches')+'</div>'
}
function wRow(x){return '<tr data-id="'+x.t+'"><th>'+x.t+'</th><td>'+x.close+'</td><td>'+x.high+'</td>'+['price','high','RVOL'].map(k=>'<td><input type="number" step="any" aria-label="'+x.t+' '+k+'"></td>').join('')+'</tr>'}
function addWild(){
 const t=$('#wwild').value;if(!t||isCore(t))return;
 $('#wbody').insertAdjacentHTML('beforeend',wRow(activeWeek().rows.find(x=>x.t===t)));
 $('#wwild').selectedOptions[0].remove();$('#wwild').selectedIndex=0;$('#wresult').textContent='Pending'
}
function reviewWeek(){
 const w=activeWeek(),time=$('#wtime').value,res=$('#wresult'),out=[];
 if(!time||time<'14:45'||time>'15:30')return res.textContent='Use 14:45–15:30 IST';
 for(const tr of document.querySelectorAll('#wbody tr')){
  const x=w.rows.find(x=>x.t===tr.dataset.id);if(!x||isCore(x.t))continue;
  const [p,h,v]=Array.from(tr.querySelectorAll('input'),z=>z.valueAsNumber);
  if(!(p>0&&h>=p&&v>0))return res.textContent='Pending · Check '+x.t;
  const s=pvmSignal(w.inputs[x.t],p,v);
  if(p>x.close&&(x.rank||h>1.05*x.close)&&s.flags.every(Boolean))out.push({t:x.t,ret:s.ret,above:p>x.high});
 }
 res.textContent=time+' IST · Review only · '+(out.sort((a,b)=>b.ret-a.ret||a.t.localeCompare(b.t)).slice(0,2).map(x=>x.t+(x.above?' above high':' near high')).join(' · ')||'No confirmations')
}

// Weekly market stages are independent of quarterly theme and earnings signals.
const sunSnapshot={"quarter":"2027Q4","date":"2 Jan 2027","rows":[["SANSERA","Small","S2",69,33740],["ATHERENERG","Small","S2",63,83617],["LAURUSLABS","Mid","S2",41,145987],["SONACOMS","Mid","S2",40,64170],["CRAFTSMAN","Small","S2",37,36062],["DIVISLAB","Large","S2",36,347684],["UNIMECH","Small","S2",36,9959],["WELSPUNLIV","Small","S2",35,25159],["LALPATHLAB","Small","S2",35,32940],["COFORGE","Mid","S2",31,100677],["PTCIL","Small","S2",31,39967],["KABRAEXTRU","Small","S2",28,2894],["PETRONET","Mid","S2",23,49155],["SYNCOMF","Small","S2",20,2924],["CYIENT","Small","S2",19,15919],["PERSISTENT","Mid","S2",13,103480],["TVSMOTOR","Large","S2",12,208991],["SAILIFE","Small","S2",11,45000],["VIJAYA","Small","S2",11,16266],["TRENT","Large","S2",10,182525],["CENTUM","Small","S2",10,7613],["ICIL","Small","S2",10,14353],["MCX","Small","S2",10,102583],["SUDEEPPHRM","Small","S2",10,18053],["RUBICON","Small","S2",10,35639],["PARAS","Small","S2",10,11720],["ALIVUS","Small","S2",10,19073],["SYRMA","Small","S2",10,31146],["PPLPHARMA","Small","S2",10,36885],["ENTERO","Small","S2",10,7526],["QPOWER","Small","S2",10,14356],["BSE","Large","S2",9,170088],["ROLEXRINGS","Small","S2",9,4992],["MANKIND","Mid","S2",9,117109],["JYOTICNC","Small","S2",9,27489],["PARAGMILK","Small","S2",9,4897],["APLLTD","Small","S2",9,23192],["FLUOROCHEM","Mid","S2",9,61428],["GROWW","Large","S2",9,156181],["UNOMINDA","Mid","S2",8,81619],["MINDACORP","Small","S2",8,19825],["ZOTA","Small","S2",8,5072],["M&M","Large","S2",7,431169],["GREAVESCOT","Small","S2",7,8446],["EICHERMOT","Large","S2",7,242865],["APOLLOHOSP","Large","S2",7,138443],["SUNPHARMA","Large","S2",7,513218],["FAZE3Q","Small","S2",7,1654],["ASTRAMICRO","Small","S2",7,18065],["INOXINDIA","Small","S2",7,23376],["METROPOLIS","Small","S2",7,13718],["TORNTPHARM","Large","S2",6,195129],["ZENTEC","Small","S2",6,16501],["FRACTAL","Small","S2",6,14658],["MAXHEALTH","Mid","S2",6,107109],["KALAMANDIR","Small","S2",6,1534],["KFINTECH","Small","S2",6,17276],["AEGISVOPAK","Small","S2",6,34902],["AEGISLOG","Small","S2",5,63459],["BAJAJHCARE","Small","S2",5,1722],["DATAPATTNS","Small","S2",5,28356],["IDEAFORGE","Small","S2",5,4023],["NEPHROPLUS","Small","S2",5,6914],["NRBBEARING","Small","S2",4,5176],["SHOPERSTOP","Small","S2",4,4845],["SOLARA","Small","S2",4,3861],["ENRIN","Mid","S2",4,118471],["POLYMED","Small","S2",3,20278],["BIOCON","Mid","S2",3,69661],["FORTIS","Mid","S2",3,68943],["AEROFLEX","Small","S2",3,6724],["HARSHA","Small","S2",3,4943],["MTARTECH","Small","S2",2,21781],["DODLA","Small","S2",2,6582],["PAYTM","Mid","S2",1,109751],["KIMS","Small","S2",1,32811],["AFFLE","Small","S2",1,24198],["BAJAJ-AUTO","Large","S1",1,298025],["SENORES","Small","S1",1,5779],["HEROMOTOCO","Mid","S3",3,105285],["TATAELXSI","Small","S3",3,22904],["HATSUN","Small","S3",3,23199],["INDNIPPON","Small","S3",3,2513],["CAMS","Small","S3",2,17442],["POWERINDIA","Large","S3",2,134698],["TRIDENT","Small","S3",1,12195],["FSL","Small","S3",1,19836],["CDSL","Small","S3",1,28033],["CYIENTDLM","Small","S3",1,5183],["NEOGEN","Small","S3",1,7151],["APOLLO","Small","S3",1,14897],["LAXMIDENTL","Small","S3",1,1061],["ABLBL","Small","S4",34,9195],["ABFRL","Small","S4",21,4066],["GOCOLORS","Small","S4",19,1163],["AMBER","Small","S4",18,21382],["OLAELEC","Small","S4",17,13536],["KAYNES","Small","S4",14,15885],["TEJASNET","Small","S4",13,7102],["CONCORDBIO","Small","S4",11,12027],["IKS","Small","S4",11,25216],["IZMO","Small","S4",7,1125],["E2E","Small","S4",7,8661],["HFCL","Small","S4",6,25056],["STLTECH","Small","S4",6,29770],["TATATECH","Small","S4",6,26722],["HERITGFOOD","Small","S4",4,3279],["PINELABS","Small","S4",3,18147],["BHARATFORG","Mid","S4",2,89588],["HIMATSEIDE","Small","S4",2,737],["GVT&D","Mid","S4",2,100756],["LINDEINDIA","Mid","S4",2,50763],["HAPPYFORGE","Small","S4",2,16571],["THYROCARE","Small","S4",2,7952],["KPITTECH","Small","S4",2,14553],["NETWEB","Small","S4",2,23944],["SAGILITY","Small","S4",2,19076],["SUVEN","Small","S4",1,7789],["PANACEABIO","Small","S4",1,2191],["MOBIKWIK","Small","S4",1,1549],["PACEDIGITK","Small","S4",1,3408]]};
const sunDefaults=()=>({stage:'S2',sector:'',theme:'',cap:'',min:'',max:'',term:'',core:false,sort:'new'});
let sf=sunDefaults();
const sunEsc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function sunRows(b){
 const data=new Map(sunSnapshot.rows.map(([t,cap,s,w,cr])=>[t,{cap:cr>0&&cr<2000?"Micro":cap,s,w,cr}]));
 const pool=researchPool(b), result=new Map();
 b.rows.forEach(([g,theme,,,members],i)=>{
  const j=b.reviews[theme]?.[0]+1;
  for(const [t] of members){
   const symbol=t.replaceAll('_','-'), market=data.get(symbol);
   const x=pool.find(v=>v.ticker===t&&!v.privateCompany);
   const earnings=b.earnings[t]?.marks[3][0];
   if(!x||(!sf.core&&isCore(t))||!([2,3].includes(j)||[2,3].includes(earnings)))continue;
   const row={...market,t,symbol,name:companyName(x),sector:groups[g],theme,g,i,j,earnings};
   if(sf.sector&&row.sector!==sf.sector||sf.theme&&theme!==sf.theme)continue;
   if(!matches([symbol,row.name,theme,row.sector].join(' '))||![symbol,row.name,theme,row.sector].join(' ').toLowerCase().includes(sf.term.trim().toLowerCase()))continue;
   const priority=v=>v===3?2:v===2?1:0;
   if(!result.has(t)||priority(j)>priority(result.get(t).j))result.set(t,row)
  }
 });
 return [...result.values()]
}
function sunChart(rows,key,title){
 const counts=new Map();
 for(const x of rows)counts.set(x[key],(counts.get(x[key])||0)+1);
 const items=[...counts].sort((a,b)=>b[1]-a[1]);
 const palette=['#144987','#0d937d','#d48a26','#7564b1','#51a7ce','#bd6680'];
 const blocks=items.map(([name,n],i)=>'<span style="width:'+100*n/rows.length+'%;background:'+palette[i%6]+'"></span>').join('');
 const legend=items.map(([name,n],i)=>'<button data-key="'+key+'" value="'+sunEsc(name)+'" onclick="sunSet(this.dataset.key,this.value)"><i style="background:'+palette[i%6]+'"></i>'+sunEsc(name)+' · '+n+' ('+Math.round(100*n/rows.length)+'%)</button>').join('');
 return '<div class="sunCard"><h3>'+title+'</h3><div class="sunTrack">'+blocks+'</div><div class="sunLegend">'+legend+'</div></div>'
}
function sunSet(k,v){sf[k]=v;if(k==='sector')sf.theme='';draw()}
function sunReset(){sf=sunDefaults();input.value='';draw()}
function drawSun(){
 const b=current();
 if(!b||b.id!==sunSnapshot.quarter){panel.innerHTML='<p>No weekly market stages saved for this quarter.</p>';return}
 const list=sunRows(b), known=list.filter(x=>x.s);
 const base=known.filter(x=>(!sf.cap||x.cap===sf.cap)&&x.w>=Number(sf.min)&&(sf.max===''||x.w<=Number(sf.max)));
 const rows=base.filter(x=>x.s===sf.stage).sort((a,b)=>(sf.sort==='new'?a.w-b.w:b.w-a.w)||a.symbol.localeCompare(b.symbol));
 const count=rows.length,fresh=rows.filter(x=>x.w===1).length,avg=count?(rows.reduce((n,x)=>n+x.w,0)/count).toFixed(1):'—';
 const pick=(k,label,values)=>'<label>'+label+'<select onchange="sunSet(this.dataset.key,this.value)" data-key="'+k+'"><option value="">All '+label.toLowerCase()+'</option>'+values.map(v=>'<option value="'+sunEsc(v)+'" '+(sf[k]===v?'selected':'')+'>'+sunEsc(v)+(k==='cap'?' Cap':'')+'</option>').join('')+'</select></label>';
 const range=(k,label)=>'<label class="range">'+label+'<input type="number" min="0" step="1" placeholder="Any" data-focus="'+k+'" value="'+sunEsc(sf[k])+'" oninput="sunType(this)"></label>';
 const stages=['S1','S2','S3','S4'].map(s=>'<button aria-pressed="'+(sf.stage===s)+'" value="'+s+'" onclick="sunSet(&quot;stage&quot;,this.value)">'+s+' · '+base.filter(r=>r.s===s).length+'</button>').join('');
 const themes=[...new Set(b.rows.filter(r=>!sf.sector||groups[r[0]]===sf.sector).map(r=>r[1]))].sort();
 const body=rows.map(x=>{
  const code=b.codes[x.t]||x.symbol, tv=(Number(code)?'BSE:'+code:'NSE:'+x.symbol);
  return '<tr><td><button onclick="seeResearch(&quot;company&quot;,&quot;'+x.t+'&quot;,'+x.g+')">'+sunEsc(x.symbol)+'</button>'+coreTag(x.t)+'<small>'+sunEsc(x.name)+'</small></td><td>'+link('https://in.tradingview.com/chart/?symbol='+encodeURIComponent(tv),'TradingView')+link('https://www.screener.in/company/'+encodeURIComponent(code)+'/','Screener')+'</td><td>'+sunEsc(x.theme)+'<small>Theme J'+x.j+' · Company '+(x.earnings?'J'+x.earnings:'—')+'</small></td><td>'+x.sector+'</td><td>'+x.cap+'<small>₹'+x.cr.toLocaleString('en-IN')+' cr</small></td><td><span class="sunPill">'+x.s+'</span></td><td><b>'+x.w+'</b></td></tr>'
 }).join('');
 panel.innerHTML='<section class="sun"><div class="sunBar"><div><h2>J-curve screener</h2><small>Nakshatra · Snapshot '+sunSnapshot.date+' · '+known.length+' of '+list.length+' matched to weekly stages</small></div><div class="switch">'+stages+'</div></div>'+
 '<div class="sunStats"><div class="sunCard">Companies in '+sf.stage+'<b>'+count+'</b></div><button onclick="sf.min=sf.max=&quot;1&quot;;draw()">New this week<b>'+fresh+'</b></button><div class="sunCard">Avg. weeks in '+sf.stage+'<b>'+avg+'</b></div></div>'+
 '<div class="sunCard"><div class="sunBar"><small>J2 or J3 in the theme or company · One row per symbol</small><button aria-pressed="'+sf.core+'" onclick="sunSet(&quot;core&quot;,!sf.core)">Include Core</button></div>'+
 '<div class="sunFilter"><label>Search<input type="search" placeholder="Name or symbol" data-focus="term" value="'+sunEsc(sf.term)+'" oninput="sunType(this)"></label>'+pick('sector','Sectors',groups)+pick('theme','Themes',themes)+pick('cap','Market caps',['Large','Mid','Small','Micro'])+range('min','Min weeks')+range('max','Max weeks')+'<button onclick="sunReset()">Reset filters</button></div>'+
 '<small>Market cap · Screener, 1 Jan 2027 close. Micro below ₹2,000 cr. Other bands follow Nakshatra.</small></div>'+
 (count?'<div class="sunGrid">'+sunChart(rows,'sector','Sector distribution')+sunChart(rows,'cap','Market cap distribution')+'</div><details class="sunCard"><summary>Theme distribution · '+new Set(rows.map(r=>r.theme)).size+' themes</summary>'+sunChart(rows,'theme','Companies by theme')+'</details><div class="sunBar" style="margin-top:18px"><h3>'+count+' companies</h3><button onclick="sunSet(&quot;sort&quot;,sf.sort===&quot;new&quot;?&quot;old&quot;:&quot;new&quot;)">Weeks '+(sf.sort==='new'?'↑':'↓')+'</button></div><div class="sunTable"><table><thead><tr><th>Symbol</th><th>Links</th><th>Theme</th><th>Sector</th><th>Market cap</th><th>Stage</th><th>Weeks</th></tr></thead><tbody>'+body+'</tbody></table></div>':'<p class="lead">'+(sf.max!==''&&+sf.min>+sf.max?'Minimum weeks exceeds maximum.':'No matching '+sf.stage+' companies. Try another stage or reset filters.')+'</p>')+'</section>'
}
function sunType(el){
 const k=el.dataset.focus,pos=el.selectionStart;
 sf[k]=k==='term'?el.value:el.value===''?'':String(Math.max(0,Math.floor(+el.value)));draw();
 const next=panel.querySelector('[data-focus="'+k+'"]');next.focus({preventScroll:true});if(pos!=null)next.setSelectionRange(pos,pos)
}
// Clarify legal names that might otherwise look like industry labels.
function companyName(x){
 return ({INVPRECQ:'Investment & Precision Castings Ltd',HARSHA:'Harsha Engineers International Ltd',ROLEXRINGS:'Rolex Rings Ltd'})[x.ticker]||x.name;
}
function drawCompanies(){
 const b=current(),head=modeNav(true)+coreControl()+legend(1)+(b?.signalVersion?rubric:legacyRules);
 if(!b){panel.innerHTML=head+'<p>No snapshot for this quarter.</p>';return}
 const only=scope>=0;
 const pool=researchPool(b);
 const seen=new Set();
 const list=pool.filter(x=>{
  if((hideCore&&isCore(x.ticker))||(only&&b.rows[x.i][0]!==scope)||seen.has(x.ticker)||!matches([x.ticker,x.name,companyName(x),x.theme,...memberships(x.ticker).filter(m=>!only||b.rows[m.i][0]===scope).map(m=>m.label)].join(' ')))return false;
  seen.add(x.ticker);return true
 });
 const sets=labels[1].map((_,k)=>list.filter(x=>b.earnings[x.ticker]?.marks[3][0]===k+1));
 const remaining=list.filter(x=>!b.earnings[x.ticker]?.marks[3][0]);
 const active=list.find(x=>x.ticker===companyPick)||sets[2][0]||list.find(x=>x.m)||list[0];
 const item=x=>'<button class="jcItem companyLabel" aria-pressed="'+(active===x)+'" onclick="chooseCompany('+pool.indexOf(x)+')"><strong>'+companyName(x)+'</strong>'+coreTag(x.ticker)+'<small>'+x.ticker+'</small></button>';
 const y=[88,153,144,83,22];
 const marks=sets.map((set,k)=>{
  const x=100+200*k;
  return '<line x1="'+x+'" x2="'+x+'" y1="'+y[k]+'" y2="191" stroke="#9cb1c8" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y[k]+'" r="18" fill="'+(k===2?'#007661':'#143d78')+'" stroke="white" stroke-width="3"/><text x="'+x+'" y="'+(y[k]+6)+'" font-size="17" text-anchor="middle" fill="white" font-weight="700">'+set.length+'</text>'
 }).join('');
 const chart='<div class="jcScroll"><div class="jcBody"><svg viewBox="0 0 1000 194" role="img" aria-label="Earnings stages. Counts and companies are listed below."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b7d7ff" stop-opacity=".6"/><stop offset="1" stop-color="#edf6ff" stop-opacity=".15"/></linearGradient></defs><rect x="402" width="196" height="194" fill="#e4f7f0" rx="12"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12 V194 H20Z" fill="url(#fade)"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12" fill="none" stroke="#275fa7" stroke-width="5" stroke-linecap="round"/><path d="M405 157 Q453 154 500 144 Q548 134 595 119" fill="none" stroke="#007661" stroke-width="6"/><text x="500" y="35" text-anchor="middle" fill="#006b55" font-size="14" font-weight="700">REVIEW FIRST</text>'+marks+'</svg><div class="jcColumns">'+sets.map((set,k)=>'<div><h3>J'+(k+1)+' · '+labels[1][k]+'</h3>'+set.map(item).join('')+'</div>').join('')+'</div></div></div>';
 panel.innerHTML=head+'<div class="jcBox"><div class="key">'+(only?groups[scope]:'All categories')+' · '+list.length+' companies · '+(list.length-remaining.length)+' staged · '+remaining.length+' for review · '+b.months[7]+'</div><h2>Operating profit acceleration</h2><p>Select a company to see its quarterly results and microsector.</p>'+(only&&scope===2?'<p>36 representatives · Results through Sep 2026. MAXHEALTH, BAJAJHCARE, ALIVUS and VIJAYA use standalone figures. Others use consolidated results. Open a name for quarterly comparisons.</p>':scope===4?'<p>Company results through Sep 2026. Milky Mist has five quarters. Ather, Sai Silks, Go Fashion, Hatsun and Sheetal use standalone figures.</p>':scope===3?'<p>Rounded ₹ crore figures. ESDS has five quarters. Private participants are shown separately.</p>':'')+''+chart+(remaining.length?'<p>Review · '+remaining.length+' with mixed signals or insufficient quarterly data</p><div class="grid">'+remaining.map(item).join('')+'</div>':'')+'</div>'+(active?'<article id="evidence"><h2>'+companyName(active)+coreTag(active.ticker)+' <span class="pill">'+active.ticker+'</span></h2>'+detailHTML(active)+'</article>':'');
}
function chooseCompany(i){companyPick=researchPool(current())[i].ticker;draw();$('#evidence').scrollIntoView({block:'start'})}
function inspectTheme(i){
 pick=i;draw();document.getElementById('evidence').scrollIntoView({block:'nearest'});
}
function drawCurve(rows){
 const period=reviews[q.selectedIndex]||{};
 const only=scope>=0;const all=rows.filter(r=>!only||r.g===scope).map(r=>({...r,v:period[r.a[0]]}));
 if(!all.length){panel.innerHTML=modeNav(false)+legend(0)+'<div class="lead">No themes in this category for the selected quarter.</div>';return}
 const query=input.value.trim().toLowerCase();
 const visible=all.filter(r=>!query||r.a.flat(3).join(' ').toLowerCase().includes(query));
 const sets=stages.map((_,k)=>visible.filter(r=>r.v?.[0]===k));
 const missing=visible.filter(r=>!r.v);
 const options=focusOnly?sets[2]:visible;
 const active=options.find(r=>r.i===pick)||sets[2][0]||options[0];
 const y=[88,153,144,83,22];
 const marks=sets.map((set,k)=>{
  const x=100+200*k;
  return '<line x1="'+x+'" x2="'+x+'" y1="'+y[k]+'" y2="191" stroke="#9cb1c8" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y[k]+'" r="18" fill="'+(k===2?'#007661':'#143d78')+'" stroke="white" stroke-width="3"/><text x="'+x+'" y="'+(y[k]+6)+'" font-size="17" text-anchor="middle" fill="white" font-weight="700">'+set.length+'</text>'
 }).join('');
 const item=r=>'<button type="button" class="jcItem" aria-pressed="'+(active===r)+'" onclick="inspectTheme('+r.i+')" title="'+r.a[0]+'">'+(r.v?.[1]||r.a[0])+'</button>';
 const chart='<div class="jcScroll"><div class="jcBody"><svg viewBox="0 0 1000 194" role="img" aria-label="Commercial development from investment through inflection to scale. Counts and sectors are listed below."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b7d7ff" stop-opacity=".6"/><stop offset="1" stop-color="#edf6ff" stop-opacity=".15"/></linearGradient></defs><rect x="402" width="196" height="194" fill="#e4f7f0" rx="12"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12 V194 H20Z" fill="url(#fade)"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12" fill="none" stroke="#275fa7" stroke-width="5" stroke-linecap="round"/><path d="M405 157 Q453 154 500 144 Q548 134 595 119" fill="none" stroke="#007661" stroke-width="6"/><text x="500" y="35" text-anchor="middle" fill="#006b55" font-size="14" font-weight="700">REVIEW FIRST</text>'+marks+'</svg><div class="jcColumns">'+sets.map((set,k)=>'<div><h3>J'+(k+1)+' · '+stages[k]+'</h3>'+set.map(item).join('')+'</div>').join('')+'</div></div></div>';
 let evidence='';
 if(active){
  const {a,i,g,v}=active;
  evidence='<article id="evidence"><div class="key">'+groups[g]+' · '+(v?stages[v[0]]:'Awaiting review')+' · '+a[3].length+' companies</div><h2>'+a[0]+'</h2><div class="jcFacts"><p><b>Why here</b>'+(v?v[2]:'No dated evidence yet.')+'</p><p><b>What to verify</b>'+(v?v[3]:a[2])+'</p></div><div class="row">'+(v?'<a href="'+v[4]+'" target="_blank" rel="noopener noreferrer">Source disclosure ↗</a>':'')+'<button onclick="view('+i+')">Explore companies →</button></div></article>'
 }
 panel.innerHTML=modeNav(false)+legend(0)+'<div class="jcBox"><div class="row"><div><div class="key">'+(only?groups[scope]:'All categories')+' · '+visible.length+' themes</div><h2>Commercial J-curve</h2></div><button id="focusToggle" aria-pressed="'+focusOnly+'" onclick="focusOnly=!focusOnly;pick=-1;draw()">'+(focusOnly?'Show all stages':'Inflection only · '+sets[2].length)+'</button></div><p>' + (only?'2 Jan 2027':current().review) + ' review · Indicative stages based on company disclosures. Select a theme to see the evidence.</p>'+
 (!options.length?'<div class="lead">No matching themes in this view.</div>':focusOnly?'<div class="jcShort">'+sets[2].map(item).join('')+'</div>':chart)+
 (!focusOnly&&missing.length?'<h3>Awaiting review</h3>'+missing.map(item).join(''):'')+
 '<small>Left to right · Commercial progress. Height illustrates the investment and payback cycle. Numbers count themes, not scores.</small></div>'+evidence+
 '<details class="jcBox"><summary>How we place a theme</summary><p>Build-out covers new investment and testing. Approaching means trials, orders or capacity with delivery still to prove. Inflection flags early conversion into shipments, earnings or a new contracted programme. Scaling reflects substantial realised business. Established means a large existing commercial base.</p><p>These are research judgements, often based on one company. Review other suppliers, repeat demand and cash margins before shortlisting. An inflection is a candidate for investigation, not a buy signal. Research priorities on the cards stay independent.</p></details>'
}

let group=Math.max(0,groups.indexOf(new URLSearchParams(location.search).get('sector'))),detail=-1;
let scope=groups.indexOf(new URLSearchParams(location.search).get('sector'));
function switchScope(n){scope=n;if(window.history){const url=new URL(location.href);if(n<0)url.searchParams.delete('sector');else url.searchParams.set('sector',groups[n]);window.history.replaceState(null,'',url.href)}pick=-1;companyPick='';focusOnly=false;input.value='';group=Math.max(n,0);draw()}
function seeResearch(target,t='',n=group){if(isCore(t))hideCore=false;scope=group=n;companyPick=t;pick=-1;if(location.hash==='#'+target)route(target);else location.hash=target}

function passesDaily(s){return s.turnover>=10&&s.flags.every(Boolean)}
function dailyBadges(s){
 return '<div class="hcChecks">'+s.flags.map((ok,i)=>'<span class="'+(ok?'hcUp':'hcWatch')+'">'+['Price','Volume','Momentum'][i]+' '+(ok?'✓':'–')+'</span>').join('')+'</div><p>'+pct(s.week)+' in 5 sessions · '+s.rv.toFixed(2)+'× volume · RSI '+s.rsi.toFixed(1)+'</p>'+
 (s.turnover<10?'<small>Below ₹10 Cr liquidity screen</small>':'')+link(s.source,'Price history')
}
function consumptionIntro(b){
 return '<div class="jcBox"><div class="key">1 Jan 2027 · Daily close</div><h3>Four confirmed leaders · One theme on watch</h3><p>190 shares sampled across 40 groups. A green reading applies to an individual company. Sector stages describe commercial adoption.</p><details><summary>How we selected five themes</summary><p>Price requires a positive five-session return and close above EMA10 above EMA21. Volume must reach 1.5× the prior 20-session mean. Momentum requires a rising Wilder RSI14 above 60. Indicators use 50 daily observations. This daily screen is separate from the weekly portfolio test.</p><p>Require a 20-session average of close × shares traded of at least ₹10 crore. Rank groups by the count passing all three tests, then the count passing at least two. Break ties with weekly, then monthly RideWinners Pulse. The weekly feed covers 28–31 December. Sandesh cleared the three tests but missed the liquidity threshold.</p><p>Consumer advertising follows the sector map. TVS Motor and Bajaj Auto also appear in Industrials and count once across all categories.</p></details></div>'
}
function consumerTag(a){
 const s=a.stocks.find(passesDaily);
 return '<div class="hcTag '+(s?'hcUp':'hcWatch')+'">'+(s?s.name+' · '+s.rv.toFixed(2)+'× volume':'Watch · No full confirmation')+'</div><small>'+a.partial+' of '+a.count+' cleared at least two tests and liquidity · Pulse '+a.pulse.join(' / ')+' (1W / 1M / 1Q)</small>'
}
function consumerStudyHTML(a){
 return '<div class="jcBox">'+consumerTag(a)+'<p>'+a.why+' '+link(a.source,'Company update')+'</p><h3>Six inflection markers</h3><div class="hcChecks">'+['Technology','Cost economics','Regulation','Capability','Paid adoption','Productive investment'].map((v,i)=>'<span class="'+(a.markers[i]==='G'?'hcUp':'hcWatch')+'">'+v+' · '+(a.markers[i]==='G'?'Favourable':'Developing')+'</span>').join('')+'</div><p>'+a.moat+' '+link(a.filing,'Supporting disclosure')+'</p><p>'+['Entry barriers','Supplier defence','Buyer defence','Substitute defence','Rivalry defence'].map((v,i)=>v+' '+a.forces[i]+'/5').join(' · ')+'</p><small>Analytical judgements. Higher scores indicate stronger protection.</small></div>'
}
function dailyList(b){
 const a=(b.consumerCompanies||[]).filter(x=>!isCore(x.ticker)&&passesDaily(x.consumer)).sort((x,y)=>y.consumer.rv-x.consumer.rv);
 if(!a.length)return '';
 return '<p>1 Jan 2027 · Daily PVM screen. Check weekly eligibility separately.</p><div class="jcScroll"><table class="hct"><thead><tr><th>Company</th><th>5D</th><th>RVOL</th><th>RSI14</th><th>Company J</th></tr></thead><tbody>'+a.map(x=>'<tr><td><button onclick="openSatelliteResearch(&quot;'+x.ticker+'&quot;,4)">'+x.name+'</button></td><td>'+pct(x.consumer.week)+'</td><td>'+x.consumer.rv.toFixed(2)+'×</td><td>'+x.consumer.rsi+'</td><td>'+transition(x,b)+'</td></tr>').join('')+'</tbody></table></div>'
}
function researchPool(b){return b.all.concat(b.itCompanies||[],b.hcCompanies||[],b.consumerCompanies||[])}
function healthTable(quotes,snapshot=null){
 const b=snapshot||current();
 return '<div class="jcScroll"><table class="hct"><thead><tr><th>Company</th><th>Close ₹</th><th>1D</th><th>5D</th><th>RVOL</th><th>Company J</th><th>Source</th></tr></thead><tbody>'+quotes.map(([t,price,day,five,rv,vol,avg])=>{
  const x=b.hcCompanies.find(z=>z.ticker===t);
  return '<tr><td>'+(x?'<button onclick="'+(snapshot?'openSatelliteResearch(&quot;'+t+'&quot;,2)':'seeResearch(&quot;company&quot;,&quot;'+t+'&quot;,2)')+'">'+(snapshot&&x.rank?'#'+x.rank+' '+companyName(x)+' · ':'')+t+coreTag(t)+'</button>':t+coreTag(t))+'</td><td>'+price.toFixed(2)+'</td><td>'+pct(day)+'</td><td>'+pct(five)+'</td><td class="'+(rv>=1&&day>0&&five>0?'hcUp':'')+'" title="'+vol+' shares vs '+avg+' average">'+rv.toFixed(2)+'×</td><td>'+(x?transition(x,b):'—')+'</td><td>'+link('https://stockanalysis.com/quote/nse/'+t+'/history/','NSE history')+'</td></tr>'
 }).join('')+'</tbody></table></div>'
}
function healthHead(b){
 const top=b.hcCompanies.filter(x=>x.rank&&!isCore(x.ticker)).sort((a,b)=>a.rank-b.rank);
 return '<div class="jcBox"><p>Original ranks shown after excluding Core. Select a ticker for its earnings history.</p>'+healthTable(top.map(x=>x.quote),b)+'<details><summary>How the rankings work</summary><p>RideWinners All Cap through the 2 Jan snapshot. The weekly list covers 28–31 Dec. The score weights 1W, 1M and 1Q Pulse at 50%, 30% and 20%. Five-session breadth breaks ties. Darker green shows stronger relative Pulse. Core companies stay in sector breadth. A single operating example does not establish a sector-wide inflection. The two lower scores were Animal Health (5.3) and Pharma MNC (4.2).</p><p>104 sampled NSE shares across the ten selected tiles. Require positive 1-day and 5-session returns and at least ₹10 crore in closing price × volume. Rank by 1 Jan volume divided by the preceding 20 sessions’ average. Five-session returns use 24 Dec closes. Below 1× is watch only. This is a separate screen from the archived quarterly Top 10.</p><p>36 representative companies have earnings curves through Sep 2026. J stages use the portal’s five-stage scale. Pulse is attention, not a return or a measure of profitability.</p>'+link('https://ridewinners.com/pulse?startDate=2026-12-26&endDate=2027-01-02&timeTab=1wk&view=grid','Weekly Pulse')+'</details></div>'
}
function healthTag(a){
 const c=a.score>=18?'#08563f':a.score>=13?'#157457':'#d9f1e6';
 return '<div class="hcTag" style="background:'+c+';color:'+(a.score>=13?'white':'#104531')+'">#'+(current().healthcare.indexOf(a)+1)+' · '+a.meta[1]+' · Pulse '+a.score.toFixed(1)+' · '+a.up+'/'+a.n+' up in 5 sessions</div><small>1W / 1M / 1Q · '+a.pulse.join(' / ')+'</small>'
}
function healthStudy(a){
 const [title,short,j,why,filing,watch,m,f,force]=a.meta;
 const notes=['Technology','Cost economics','Regulation','Capability','Paid adoption','Productive investment'];
 return '<div class="jcBox">'+healthTag(a)+'<h2>'+short+' · Sector J'+j+'</h2><p>'+why+' '+link(a.src,'Operating evidence')+'</p><p>'+filing+' '+link(a.doc,'IPO filing')+'</p><h3>Six inflection markers</h3><div class="hcChecks">'+notes.map((s,i)=>'<span class="'+(m[i]==='G'?'hcUp':'hcWatch')+'">'+s+' · '+(m[i]==='G'?'Favourable':'Developing')+'</span>').join('')+'</div><h3>Porter’s five forces · 5 is most defensible</h3><p>'+['Entry barriers','Supplier leverage defence','Buyer leverage defence','Substitute defence','Rivalry defence'].map((s,i)=>s+' '+f[i]+'/5').join(' · ')+'</p><p>'+force+' Ratings are research judgements for the focus activity.</p><details><summary>Price and volume · '+a.n+' sampled shares · 1 Jan 2027</summary>'+healthTable(a.quotes)+'</details></div>'
}
function itStage(t){
 const b=current(),x=researchPool(b).find(c=>c.ticker===t);
 if(x.privateCompany)return '<p>Private · Earnings stage unavailable</p>';
 return '<button onclick="seeResearch(&quot;company&quot;,&quot;'+t+'&quot;)">Company '+transition(x)+' →</button>'
}
function go(i){scope=i;companyPick='';group=i;detail=-1;input.value='';draw();window.scrollTo(0,0)}
function view(i){if(i>=0)group=current().rows[i][0];detail=i;draw();window.scrollTo(0,0)}
function closeSearch(){input.value='';form.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();draw()}
toggle.onclick=()=>{if(!form.hidden)return closeSearch();form.hidden=false;toggle.setAttribute('aria-expanded','true');input.focus()};
document.onkeydown=e=>{if(e.key==='Escape'&&!form.hidden){e.preventDefault();closeSearch()}};
form.onsubmit=e=>e.preventDefault();input.oninput=()=>{detail=-1;draw()};q.onchange=()=>{pick=-1;companyPick='';starOnly=false;focusOnly=false;detail=-1;input.value='';draw()};
$('.brand').onclick=e=>{scope=-1;group=0;route('')};
function draw(){
 sources=current()?.sources||[];
 const rows=quarters[q.selectedIndex].map(([g,...a],i)=>({a,i,g}));
 document.querySelectorAll('.sections a').forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')==='#'+(dvPage==='company'?'jcurve':dvPage)?'page':'false'));
 const watch=dvPage==='satellite'||dvPage==='ipo'||dvPage==='sunrise';
 tabs.hidden=curve||watch;

 $('main h1').textContent=dvPage==='ipo'?'IPO Watchlist':dvPage==='sunrise'?'Sunrise Watchlist':curve?'J-curve':'Sector research';
 q.hidden=dvPage==='satellite';$('main .top .key').textContent=q.hidden?'Dhanvarsha · Weekly review':'Sunrise sectors · Quarterly review';if(q.hidden){$('main h1').textContent='Satellite Portfolio';return drawSatellite()}if(dvPage==='ipo')return drawIPO();
 if(dvPage==='sunrise'&&detail<0)return drawWeekly(rows);
 if(dvPage==='company'&&detail<0)return drawCompanies();
 if(curve&&detail<0)return drawCurve(rows);
 tabs.innerHTML=groups.map((g,i)=>'<button aria-pressed="'+(group===i)+'" class="'+(group===i?'active':'')+'" onclick="go('+i+')">'+g+' · '+rows.filter(r=>r.g===i).length+'</button>').join('');
 const term=input.value.trim().toLowerCase();
 if(detail>=0){
 const [name,desc,question,companies]=rows[detail].a;
 panel.innerHTML='<button class="back" onclick="view(-1)">← Back to '+(dvPage==='sunrise'?'watchlist':curve?'J-curve':'themes')+'</button><div class="key">'+groups[rows[detail].g]+' · '+companies.length+' companies'+(detail<2?' · Priority 0'+(detail+1):'')+'</div><h1>'+name+'</h1>'+([2,3,4].includes(rows[detail].g)&&current().itCompanies?'<p>Sector '+badge(current().reviews[name][0]+1)+' · Porter '+rows[detail].a[4]+'/25 · Company results through Sep 2026</p>':'')+'<div class="lead"><span class="key">Research question</span><p>'+question+'</p></div>'+(rows[detail].g===4&&current().consumerStudy?consumerStudyHTML(current().consumerStudy[rows[detail].a[5]]):rows[detail].g===2&&current().hcCompanies?healthStudy(current().healthcare[rows[detail].a[5]]):'')+'<div class="grid">'+companies.map(([ticker,n,model,scope,role,ref])=>'<article class="card"><div class="row"><span class="pill">'+ticker+'</span>'+coreTag(ticker)+'<small>'+model+'</small></div><h2>'+n+'</h2><p><b>Business model</b>'+(role?scope:model)+'</p><p><b>'+(role?'How it participates':'Exposure to verify')+'</b>'+(role||scope)+'</p>'+([2,3,4].includes(rows[detail].g)&&current().itCompanies?(rows[detail].g===4?dailyBadges(current().consumerCompanies.find(x=>x.ticker===ticker).consumer):'')+itStage(ticker):'')+(ref?'<div class="foot"><a href="'+sources[ref]+'" target="_blank" rel="noopener noreferrer">'+([2,4].includes(rows[detail].g)?'Quarterly results':'Company disclosure')+' ↗</a></div>':'')+'</article>').join('')+'</div>';return}
 const list=rows.filter(r=>term?r.a.flat(3).join(" ").toLowerCase().includes(term):r.g===group);
 const count=new Set(list.flatMap(r=>r.a[3].map(c=>c[0]))).size;
 panel.innerHTML=(group===4&&current()?.consumerStudy?consumptionIntro(current()):group===3&&current()?.itCompanies?'<p>2 Jan 2027 · Select a theme or compare all five. Earnings use rounded ₹ crore figures through Sep 2026.</p>':'')+'<div class="top"><p>'+(term?'Across categories':groups[group])+' · '+list.length+' themes · '+count+' distinct companies</p><small>'+(current()?([2,3,4].includes(group)&&current().itCompanies?'2 Jan 2027':current().review)+' review':'')+'</small></div>'+(list.length?'<div class="grid">'+list.map(({a:[name,desc,question,c],i,g})=>'<button class="card '+(i===0?'primary':'')+'" onclick="view('+i+')"><div class="row"><span class="pill">'+(i<2?'PRIORITY 0'+(i+1):groups[g].toUpperCase())+'</span><small>'+c.length+' companies'+(c.some(y=>isCore(y[0]))?' · '+c.filter(y=>isCore(y[0])).length+' CORE':'')+'</small></div><h2>'+name+'</h2>'+([2,3,4].includes(g)&&current().itCompanies?badge(current().reviews[name][0]+1):'')+'<p>'+desc+'</p>'+(g===4&&current().consumerStudy?consumerTag(current().consumerStudy[rows[i].a[5]]):g===2&&current().hcCompanies?healthTag(current().healthcare[rows[i].a[5]]):'')+'<div class="foot"><span>Explore companies</span><span>→</span></div></button>').join('')+'</div>':'<div class="lead">'+(term?'No matching themes.':'No research added for this selection yet.')+'</div>');
}
draw();
</script></body></html>`;
}
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/') return new Response(null,{status:404});
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const settings = await env.DB.prepare('SELECT name, tagline FROM site_settings WHERE id = 1').first();
    if (!settings) return new Response('Setup incomplete',{status:503});
    const history=await archive(env.DB);const weeks=await weeklyArchive(env.DB,history);
    return new Response(request.method === 'HEAD' ? null : page(settings,history.map(withIT).map(withHealth).map(withConsumption).map(reassess),weeks),{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
  }
};
