import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query 
} from 'firebase/firestore';
import { 
  Trophy, Plus, Trash2, X, Activity, Download, Upload, 
  ChevronDown, ChevronUp, Target, Loader2, Edit2, Check, 
  Video, LogOut, LogIn, Layout, Pencil, Share2, Link as LinkIcon, Printer, Undo2, ArrowLeft
} from 'lucide-react';

// --- Error Boundary ---
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full text-center">
            <h2 className="text-xl font-bold text-red-600 mb-2">App Error</h2>
            <button onClick={() => window.location.reload()} className="px-6 py-3 bg-slate-900 text-white rounded-lg font-bold">Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Login Screen Component ---
const LoginScreen = ({ onLogin, loading }) => (
  <div className="min-h-screen relative flex flex-col bg-black">
    {/* Full-screen splash - object-contain keeps full image, no side cropping */}
    <img 
      src="/splash.jpg" 
      alt="HoopStats" 
      className="absolute inset-0 w-full h-full object-contain"
    />
    
    {/* Dark gradient at bottom so button is readable */}
    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

    {/* Spacer to push button to bottom */}
    <div className="flex-1" />

    {/* Login button at bottom */}
    <div className="relative z-10 p-6 pb-10">
      <button 
        onClick={onLogin} 
        disabled={loading}
        className="w-full flex items-center justify-center gap-3 bg-orange-600 text-white py-4 rounded-2xl font-bold text-lg shadow-xl active:scale-95 transition-transform disabled:opacity-70"
      >
        {loading ? <Loader2 className="animate-spin" /> : <LogIn size={22} />}
        Sign in with Google
      </button>
      <p className="text-center text-white/60 text-xs mt-3">Your data is private and saved to your account.</p>
    </div>
  </div>
);

const BasketballTrackerContent = () => {
  // --- State ---
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true); 
  const [loginLoading, setLoginLoading] = useState(false); 
  
  // Shared Mode State
  const [sharedUid, setSharedUid] = useState(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  const [allGames, setAllGames] = useState([]); 
  const [dataLoading, setDataLoading] = useState(false);
  
  // Seasons State
  const [seasons, setSeasons] = useState([{ id: 'default', name: '2024 Season' }]);
  const [activeSeasonId, setActiveSeasonId] = useState('default');
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState(false);
  const [newSeasonName, setNewSeasonName] = useState('');

  // UI State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [gameToDelete, setGameToDelete] = useState(null);
  const [editingGame, setEditingGame] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' });
  const [playerName, setPlayerName] = useState('Name');
  const [isEditingName, setIsEditingName] = useState(false);

  // Form + Live mode
  const initialFormState = {
    date: new Date().toISOString().split('T')[0], opponent: '', result: 'W', score: '',
    pts: 0, oreb: 0, dreb: 0, reb: 0, ast: 0, stl: 0, blk: 0, to: 0, pf: 0,
    ftm: 0, fta: 0, ftmiss: 0,
    fg2m: 0, fg2a: 0, fg2miss: 0,
    fg3m: 0, fg3a: 0, fg3miss: 0,
    videoUrl: '', 
    notes: ''
  };
  const [formData, setFormData] = useState(initialFormState);
  const [entryMode, setEntryMode] = useState('manual'); // 'manual' | 'live'
  const [historyStack, setHistoryStack] = useState([]);

  // Refs
  const fb = useRef({ auth: null, db: null });
  const fileInputRef = useRef(null);

  // --- 1. Init & Auth ---
  useEffect(() => {
    const init = async () => {
      try {
        const config = {
          apiKey: "AIzaSyDLHMMlNUcuRpA2vsDzNiZwOPSbuno9ICY",
          authDomain: "mystats-388fd.firebaseapp.com",
          projectId: "mystats-388fd",
          storageBucket: "mystats-388fd.firebasestorage.app",
          messagingSenderId: "648883026318",
          appId: "1:648883026318:web:e0446a2ff5b45bff280cdf"
        };
        
        const app = initializeApp(config);
        const auth = getAuth(app);
        const db = getFirestore(app);
        
        fb.current = { auth, db };

        // CHECK URL FOR SHARED USER
        const queryParams = new URLSearchParams(window.location.search);
        const uidFromUrl = queryParams.get('uid');

        if (uidFromUrl) {
            setSharedUid(uidFromUrl);
            setIsReadOnly(true);
            setAuthLoading(false);
        } else {
            onAuthStateChanged(auth, (u) => {
                setUser(u);
                setAuthLoading(false);
            });
        }

      } catch (e) {
        console.error("Init Error:", e);
        setAuthLoading(false);
      }
    };
    init();
  }, []);

  // --- 2. Data Sync ---
  useEffect(() => {
    const targetUid = sharedUid || (user ? user.uid : null);
    
    if (!targetUid || !fb.current.db) {
        if (!targetUid) setAllGames([]);
        return;
    }
    
    setDataLoading(true);
    const { db } = fb.current;
    
    const q = query(collection(db, 'users', targetUid, 'games'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedGames = [];
      let loadedConfigName = null;
      let loadedSeasons = null;

      snapshot.docs.forEach(doc => {
          const data = doc.data();
          if (doc.id === '_CONFIG_') {
              if (data.playerName) loadedConfigName = data.playerName;
          } else if (doc.id === '_SEASONS_') {
              if (data.seasons && Array.isArray(data.seasons)) {
                  loadedSeasons = data.seasons;
                  if (data.activeSeasonId) setActiveSeasonId(data.activeSeasonId); 
              }
          } else {
              loadedGames.push({ id: doc.id, ...data });
          }
      });

      setAllGames(loadedGames);
      if (loadedConfigName) setPlayerName(loadedConfigName);
      if (loadedSeasons) setSeasons(loadedSeasons);
      setDataLoading(false);
    }, (err) => {
      console.error("Sync Error", err);
      if (err.code === 'permission-denied') {
          alert("This profile is private.");
      }
      setDataLoading(false);
    });

    return () => unsubscribe();
  }, [user, sharedUid]);

  // --- Auth Actions ---
  const handleLogin = async () => {
      if (!fb.current.auth) return;
      setLoginLoading(true);
      try {
          const provider = new GoogleAuthProvider();
          await signInWithPopup(fb.current.auth, provider);
      } catch (error) {
          console.error("Login Failed", error);
          alert("Login failed. Please check your browser popup blocker settings.");
      }
      setLoginLoading(false);
  };

  const handleLogout = async () => {
      if (!fb.current.auth) return;
      try {
          await signOut(fb.current.auth);
          window.location.href = window.location.origin;
      } catch (error) {
          console.error("Logout Failed", error);
      }
  };

  const copyShareLink = () => {
      if (!user) return;
      const url = `${window.location.origin}?uid=${user.uid}`;
      navigator.clipboard.writeText(url);
      alert("Link copied! Send it to Grandma.");
  };

  // --- PRINT GAME SHEET FEATURE ---
  const printGameSheet = () => {
      const w = window.open('', '_blank');
      const html = `
        <html>
        <head>
          <title>HoopStats Game Sheet</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
             @media print { 
                body { -webkit-print-color-adjust: exact; } 
                .page-break { page-break-after: always; }
             }
             .circle { width: 14px; height: 14px; border: 1px solid #999; border-radius: 50%; display: inline-block; margin-right: 4px; }
          </style>
        </head>
        <body class="bg-white text-black p-8 font-sans">
          
          ${[1, 2].map(() => `
            <div class="border-2 border-black p-4 mb-8">
               <div class="flex justify-between items-end border-b-2 border-black pb-2 mb-4">
                  <div>
                      <h1 class="text-2xl font-black uppercase tracking-tighter">HoopStats Log</h1>
                  </div>
                  <div class="flex gap-8 text-sm font-bold">
                     <div class="w-32 border-b border-black">Date:</div>
                     <div class="w-48 border-b border-black">Opponent:</div>
                     <div class="w-24 border-b border-black">Score:</div>
                     <div class="w-16 border-b border-black">W / L</div>
                  </div>
               </div>

               <div class="mb-4">
                  <div class="flex text-xs font-bold uppercase border-b border-gray-300 mb-1">
                      <div class="w-24">Shot Type</div>
                      <div class="flex-1 text-center">Makes (Tally)</div>
                      <div class="flex-1 text-center">Misses (Tally)</div>
                  </div>
                  ${[{l:'Free Throw', s:'1pt'}, {l:'2-Point FG', s:'2pt'}, {l:'3-Point FG', s:'3pt'}].map(r => `
                      <div class="flex items-center py-2 border-b border-dotted border-gray-300">
                          <div class="w-24 font-bold text-sm">${r.l}</div>
                          <div class="flex-1 px-2 leading-loose text-green-700">
                             ${Array(15).fill('<div class="circle border-green-600"></div>').join('')}
                          </div>
                          <div class="flex-1 px-2 leading-loose text-red-400">
                             ${Array(15).fill('<div class="circle border-red-300"></div>').join('')}
                          </div>
                      </div>
                  `).join('')}
               </div>

               <div class="grid grid-cols-6 gap-2 mb-4">
                  ${['OFF REB', 'DEF REB', 'ASSIST', 'STEAL', 'BLOCK', 'TURNOVER'].map(stat => `
                     <div class="border border-black h-24 p-1">
                        <div class="text-[10px] font-bold text-center uppercase bg-gray-100 mb-1">${stat}</div>
                     </div>
                  `).join('')}
               </div>

               <div class="grid grid-cols-4 gap-4">
                   <div class="col-span-1 border border-black h-16 p-1">
                       <div class="text-[10px] font-bold text-center uppercase bg-gray-100">FOULS</div>
                       <div class="flex justify-center gap-1 mt-2">
                          ${[1,2,3,4,5,6].map(n => `<div class="w-4 h-4 border border-black text-[9px] text-center leading-3">${n}</div>`).join('')}
                       </div>
                   </div>
                   <div class="col-span-3 border border-black h-16 p-1">
                       <div class="text-[10px] font-bold uppercase text-gray-400">Game Notes</div>
                   </div>
               </div>
            </div>
          `).join('')}

          <div class="text-center text-xs text-gray-400 mt-4">Print this sheet to track stats manually during the game.</div>

          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
        </html>
      `;
      w.document.write(html);
      w.document.close();
  };

  // --- Derived State ---
  const currentSeasonGames = useMemo(() => {
      if (activeSeasonId === 'all_time') return allGames;
      return allGames.filter(g => {
          if (!g.seasonId) return activeSeasonId === 'default';
          return g.seasonId === activeSeasonId;
      });
  }, [allGames, activeSeasonId]);

  // --- Database Helper ---
  const getUserRef = (docId) => {
      if (isReadOnly || !user || !fb.current.db) return null;
      return doc(fb.current.db, 'users', user.uid, 'games', docId);
  };

  // --- Actions ---
  const handleCreateSeason = async (e) => {
      e.preventDefault();
      if (!newSeasonName.trim() || isReadOnly) return;

      const newId = `s_${Date.now()}`;
      const newSeasonList = [...seasons, { id: newId, name: newSeasonName }];
      
      setSeasons(newSeasonList);
      setActiveSeasonId(newId);
      setIsSeasonModalOpen(false);
      setNewSeasonName('');

      const ref = getUserRef('_SEASONS_');
      if (ref) {
          await setDoc(ref, { 
              seasons: newSeasonList,
              activeSeasonId: newId,
              _hidden: true 
          });
      }
  };

  const handleRenameSeason = async () => {
      if (activeSeasonId === 'all_time' || isReadOnly) return;
      const currentSeason = seasons.find(s => s.id === activeSeasonId);
      if (!currentSeason) return;

      const newName = prompt("Rename Season:", currentSeason.name);
      if (!newName || newName.trim() === '' || newName === currentSeason.name) return;

      const updatedSeasons = seasons.map(s => 
          s.id === activeSeasonId ? { ...s, name: newName } : s
      );

      setSeasons(updatedSeasons);

      const ref = getUserRef('_SEASONS_');
      if (ref) await setDoc(ref, { seasons: updatedSeasons }, { merge: true });
  };

  const handleDeleteSeason = async () => {
      if (activeSeasonId === 'all_time' || isReadOnly) return;
      const seasonToDelete = seasons.find(s => s.id === activeSeasonId);
      if (!seasonToDelete) return;

      if (!window.confirm(`Are you sure you want to delete "${seasonToDelete.name}"?\n\nThis will remove the season from your list. Games will be hidden.`)) {
          return;
      }

      const newSeasonList = seasons.filter(s => s.id !== activeSeasonId);
      
      if (newSeasonList.length === 0) {
          newSeasonList.push({ id: 'default', name: 'Default Season' });
      }

      setSeasons(newSeasonList);
      setActiveSeasonId('all_time'); 

      const ref = getUserRef('_SEASONS_');
      if (ref) await setDoc(ref, { 
          seasons: newSeasonList,
          activeSeasonId: 'all_time'
      }, { merge: true });
  };

  const handleSeasonChange = async (e) => {
      const newId = e.target.value;
      setActiveSeasonId(newId);
      
      if (!isReadOnly && newId !== 'all_time') {
           const ref = getUserRef('_SEASONS_');
           if (ref) await setDoc(ref, { activeSeasonId: newId }, { merge: true });
      }
  };

  const saveSharedName = async () => {
      setIsEditingName(false);
      const ref = getUserRef('_CONFIG_');
      if (ref) {
          await setDoc(ref, { playerName: playerName, _hidden: true }, { merge: true });
      }
  };

  const recalculateDerived = (next) => {
    next.pts = (next.ftm || 0) + ((next.fg2m || 0) * 2) + ((next.fg3m || 0) * 3);
    next.reb = (next.oreb || 0) + (next.dreb || 0);
    next.fta = (next.ftm || 0) + (next.ftmiss || 0);
    next.fg2a = (next.fg2m || 0) + (next.fg2miss || 0);
    next.fg3a = (next.fg3m || 0) + (next.fg3miss || 0);
    return next;
  };

  const handleInput = (e) => {
    const { name, value, type } = e.target;
    const val = type === 'number' ? (value === '' ? 0 : parseFloat(value)) : value;
    
    setFormData(prev => {
      const next = { ...prev, [name]: val };
      return recalculateDerived(next);
    });
  };

  const incrementStat = (key) => {
    setHistoryStack(prev => [...prev, { key, prevValue: formData[key] || 0 }]);
    setFormData(prev => {
      const next = { ...prev, [key]: (prev[key] || 0) + 1 };
      return recalculateDerived(next);
    });
  };

  const undoLast = () => {
    if (historyStack.length === 0) return;
    const last = historyStack[historyStack.length - 1];
    setHistoryStack(prev => prev.slice(0, -1));
    setFormData(prev => {
      const next = { ...prev, [last.key]: last.prevValue };
      return recalculateDerived(next);
    });
  };

  const openNewGame = () => {
    setEditingGame(null);
    setFormData(initialFormState);
    setHistoryStack([]);
    setEntryMode('live');
    setIsModalOpen(true);
  };

  const saveGame = async (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    
    const gameId = editingGame ? String(editingGame) : String(Date.now());
    const targetSeasonId = activeSeasonId === 'all_time' ? 'default' : activeSeasonId;

    const newGame = { 
        ...formData, 
        id: gameId,
        seasonId: targetSeasonId 
    };

    const ref = getUserRef(gameId);
    if (ref) {
        try {
            await setDoc(ref, newGame);
            setIsModalOpen(false);
            setHistoryStack([]);
        } catch (err) {
            console.error("Save Failed", err);
            alert("Save failed. Check connection.");
        }
    }
  };

  const deleteGame = async () => {
    if (!gameToDelete || isReadOnly) return;
    const ref = getUserRef(String(gameToDelete));
    if (ref) {
        await deleteDoc(ref);
        setGameToDelete(null);
    }
  };

  const exportCSV = () => {
    const head = ['Season', 'Date','Opponent','Result','Score','PTS','OREB','DREB','TOT','AST','STL','BLK','TO','PF','FTM','FTA','2PM','2PA','3PM','3PA','Notes', 'Video URL'];
    const rows = allGames.map(g => {
        const sName = seasons.find(s => s.id === g.seasonId)?.name || 'Default';
        return [
            `"${sName}"`,
            g.date, `"${g.opponent}"`, g.result, g.score, g.pts, g.oreb, g.dreb, g.reb, g.ast, g.stl, g.blk, g.to, g.pf,
            g.ftm, g.fta, g.fg2m, g.fg2a, g.fg3m, g.fg3a, `"${g.notes}"`, `"${g.videoUrl || ''}"`
        ].join(',')
    });
    const blob = new Blob([[head.join(','), ...rows].join('\n')], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'stats.csv'; a.click();
  };

  const openEdit = (g) => {
    if (isReadOnly) {
        if (g.videoUrl) window.open(g.videoUrl, '_blank');
        return;
    }

    setEditingGame(g.id);
    let d = { ...initialFormState, ...g };
    if (!d.ftmiss) d.ftmiss = Math.max(0, (d.fta||0) - (d.ftm||0));
    if (!d.fg2miss) d.fg2miss = Math.max(0, (d.fg2a||0) - (d.fg2m||0));
    if (!d.fg3miss) d.fg3miss = Math.max(0, (d.fg3a||0) - (d.fg3m||0));
    setFormData(d);
    setHistoryStack([]);
    setEntryMode('manual');
    setIsModalOpen(true);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || isReadOnly) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        const rows = text.split('\n');
        const header = rows[0].split(',');
        const hasSeasonCol = header[0].trim().replace(/"/g, '') === 'Season';
        
        const dataRows = rows.slice(1);
        
        let importedCount = 0;
        let skippedCount = 0;
        const { db } = fb.current;

        const existingFingerprints = new Set(allGames.map(g => 
            `${g.date}_${(g.opponent || '').trim().toLowerCase()}`
        ));

        let currentSeasonsList = [...seasons]; 
        let seasonsUpdated = false;

        for (const row of dataRows) {
            if (!row.trim()) continue;
            const matches = row.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(val => val.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
            
            let seasonName = 'Default';
            let dateIdx = 0;
            
            if (hasSeasonCol) {
                seasonName = matches[0];
                dateIdx = 1;
            } else {
                dateIdx = 0;
            }

            if (matches.length < 5) continue;

            const gameDate = matches[dateIdx] || new Date().toISOString().split('T')[0];
            const gameOpp = matches[dateIdx+1] || 'Unknown';
            const fingerprint = `${gameDate}_${gameOpp.trim().toLowerCase()}`;

            if (existingFingerprints.has(fingerprint)) {
                skippedCount++;
                continue; 
            }

            let targetSeasonId = activeSeasonId; 
            if (targetSeasonId === 'all_time') targetSeasonId = 'default';

            if (hasSeasonCol) {
                const existingSeason = currentSeasonsList.find(s => s.name === seasonName);
                if (existingSeason) {
                    targetSeasonId = existingSeason.id;
                } else {
                    const newId = `s_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                    const newSeasonObj = { id: newId, name: seasonName };
                    currentSeasonsList.push(newSeasonObj);
                    targetSeasonId = newId;
                    seasonsUpdated = true;
                }
            }

            const newGame = {
                id: String(Date.now() + Math.random()),
                seasonId: targetSeasonId,
                date: gameDate,
                opponent: gameOpp,
                result: matches[dateIdx+2] || 'W',
                score: matches[dateIdx+3] || '',
                pts: Number(matches[dateIdx+4]) || 0,
                oreb: Number(matches[dateIdx+5]) || 0,
                dreb: Number(matches[dateIdx+6]) || 0,
                reb: Number(matches[dateIdx+7]) || 0,
                ast: Number(matches[dateIdx+8]) || 0,
                stl: Number(matches[dateIdx+9]) || 0,
                blk: Number(matches[dateIdx+10]) || 0,
                to: Number(matches[dateIdx+11]) || 0,
                pf: Number(matches[dateIdx+12]) || 0,
                ftm: Number(matches[dateIdx+13]) || 0,
                fta: Number(matches[dateIdx+14]) || 0,
                fg2m: Number(matches[dateIdx+15]) || 0,
                fg2a: Number(matches[dateIdx+16]) || 0,
                fg3m: Number(matches[dateIdx+17]) || 0,
                fg3a: Number(matches[dateIdx+18]) || 0,
                notes: matches[dateIdx+19] || '',
                videoUrl: matches[dateIdx+20] || ''
            };

            const ref = doc(db, 'users', user.uid, 'games', newGame.id);
            await setDoc(ref, newGame);
            importedCount++;
            existingFingerprints.add(fingerprint); 
        }
        
        if (seasonsUpdated) {
            setSeasons(currentSeasonsList);
            const ref = doc(db, 'users', user.uid, 'games', '_SEASONS_');
            await setDoc(ref, { 
                seasons: currentSeasonsList,
                activeSeasonId: activeSeasonId, 
                _hidden: true 
            });
        }
        
        alert(`Import Complete!\nAdded: ${importedCount}\nSkipped (Duplicates): ${skippedCount}`);
        event.target.value = null;
      } catch (err) { alert("Error parsing CSV: " + err.message); }
    };
    reader.readAsText(file);
  };

  const triggerImport = () => { if (fileInputRef.current) fileInputRef.current.click(); };

  // --- Stats Engine ---
  const stats = useMemo(() => {
    if (!currentSeasonGames.length) return null;
    const count = currentSeasonGames.length;
    const add = (a, b) => (Number(a)||0) + (Number(b)||0);
    const t = currentSeasonGames.reduce((acc, g) => ({
      pts: add(acc.pts, g.pts), reb: add(acc.reb, g.reb), ast: add(acc.ast, g.ast),
      oreb: add(acc.oreb, g.oreb), dreb: add(acc.dreb, g.dreb),
      stl: add(acc.stl, g.stl), blk: add(acc.blk, g.blk),
      to: add(acc.to, g.to), pf: add(acc.pf, g.pf),
      ftm: add(acc.ftm, g.ftm), fta: add(acc.fta, g.fta),
      fg2m: add(acc.fg2m, g.fg2m), fg2a: add(acc.fg2a, g.fg2a),
      fg3m: add(acc.fg3m, g.fg3m), fg3a: add(acc.fg3a, g.fg3a),
    }), { pts:0, reb:0, ast:0, oreb:0, dreb:0, stl:0, blk:0, to:0, pf:0, ftm:0, fta:0, fg2m:0, fg2a:0, fg3m:0, fg3a:0 });

    const pct = (m, a) => a > 0 ? ((m/a)*100).toFixed(1) : '0.0';

    return {
      totals: t,
      avgs: {
        ppg: (t.pts/count).toFixed(1), 
        rpg: (t.reb/count).toFixed(1), 
        apg: (t.ast/count).toFixed(1),
        spg: (t.stl/count).toFixed(1), 
        topg: (t.to/count).toFixed(1),
        pfpg: (t.pf/count).toFixed(1),
        ftPct: pct(t.ftm, t.fta), fg2Pct: pct(t.fg2m, t.fg2a), fg3Pct: pct(t.fg3m, t.fg3a)
      },
      record: `${currentSeasonGames.filter(g=>g.result==='W').length}-${currentSeasonGames.filter(g=>g.result==='L').length}`
    };
  }, [currentSeasonGames]);

  const sortedGames = useMemo(() => {
    let list = [...currentSeasonGames];
    list.sort((a, b) => {
      let va = a[sortConfig.key], vb = b[sortConfig.key];
      if (sortConfig.key !== 'opponent' && sortConfig.key !== 'result') {
         va = Number(va)||0; vb = Number(vb)||0;
      }
      if (va < vb) return sortConfig.direction === 'ascending' ? -1 : 1;
      if (va > vb) return sortConfig.direction === 'ascending' ? 1 : -1;
      return 0;
    });
    return list;
  }, [currentSeasonGames, sortConfig]);

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction: (sortConfig.key === key && sortConfig.direction === 'ascending') ? 'descending' : 'ascending'
    });
  };

  if (authLoading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-slate-400"/></div>;

  if (!user && !isReadOnly) {
      return <LoginScreen onLogin={handleLogin} loading={loginLoading} />;
  }

  // ========== FULL SCREEN ADD / EDIT GAME VIEW ==========
  if (isModalOpen && !isReadOnly) {
    return (
      <div className="min-h-screen bg-slate-50 text-gray-800 font-sans flex flex-col">
        {/* Sticky Header */}
        <div className="bg-white border-b sticky top-0 z-20 safe-top">
          <div className="flex items-center justify-between px-3 py-3">
            <button 
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="flex items-center gap-1 text-slate-600 font-medium px-2 py-2 -ml-1 rounded-lg active:bg-slate-100"
            >
              <ArrowLeft size={20} />
              <span className="text-sm">Back</span>
            </button>
            <h1 className="font-bold text-lg">{editingGame ? 'Edit Game' : 'Add Game'}</h1>
            <button 
              type="button"
              onClick={saveGame}
              className="bg-orange-600 text-white font-bold px-4 py-2 rounded-lg text-sm active:bg-orange-700"
            >
              Save
            </button>
          </div>
        </div>

        <form onSubmit={saveGame} className="flex-1 overflow-y-auto p-4 space-y-5 pb-10">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Date</label>
              <input required type="date" name="date" value={formData.date} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white"/>
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Opponent</label>
              <input required type="text" name="opponent" value={formData.opponent} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white"/>
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Result</label>
              <select name="result" value={formData.result} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white">
                <option value="W">Win</option>
                <option value="L">Loss</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Score</label>
              <input type="text" name="score" value={formData.score} onChange={handleInput} placeholder="50-48" className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-base bg-white"/>
            </div>
          </div>

          {/* MODE TOGGLE */}
          <div className="flex bg-slate-200/70 rounded-2xl p-1.5">
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
                entryMode === 'manual' 
                  ? 'bg-white text-slate-800 shadow' 
                  : 'text-slate-500'
              }`}
            >
              Manual Entry
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('live')}
              className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
                entryMode === 'live' 
                  ? 'bg-orange-600 text-white shadow' 
                  : 'text-slate-500'
              }`}
            >
              Quick Tap
            </button>
          </div>

          {/* ========== QUICK TAP MODE ========== */}
          {entryMode === 'live' && (
            <div className="space-y-5">
              {/* Points summary */}
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-center justify-between">
                <div className="text-sm font-bold text-orange-800">Live Points</div>
                <div className="text-4xl font-black text-orange-600">{formData.pts}</div>
              </div>

              {/* Shooting */}
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Shooting</div>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => incrementStat('fg3m')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-green-700">3PT Made</span>
                    <span className="text-3xl font-black text-green-600">{formData.fg3m}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('fg3miss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-red-600">3PT Miss</span>
                    <span className="text-3xl font-black text-red-500">{formData.fg3miss}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('fg2m')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-green-700">2PT Made</span>
                    <span className="text-3xl font-black text-green-600">{formData.fg2m}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('fg2miss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-red-600">2PT Miss</span>
                    <span className="text-3xl font-black text-red-500">{formData.fg2miss}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('ftm')} className="bg-green-50 border-2 border-green-200 active:scale-95 active:bg-green-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-green-700">FT Made</span>
                    <span className="text-3xl font-black text-green-600">{formData.ftm}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('ftmiss')} className="bg-red-50 border-2 border-red-200 active:scale-95 active:bg-red-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-red-600">FT Miss</span>
                    <span className="text-3xl font-black text-red-500">{formData.ftmiss}</span>
                  </button>
                </div>
              </div>

              {/* Rebounds */}
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Rebounds</div>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => incrementStat('oreb')} className="bg-blue-50 border-2 border-blue-200 active:scale-95 active:bg-blue-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-blue-700">Off Reb</span>
                    <span className="text-3xl font-black text-blue-600">{formData.oreb}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('dreb')} className="bg-blue-50 border-2 border-blue-200 active:scale-95 active:bg-blue-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-blue-700">Def Reb</span>
                    <span className="text-3xl font-black text-blue-600">{formData.dreb}</span>
                  </button>
                </div>
              </div>

              {/* Other stats */}
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400 mb-2 tracking-wide">Other</div>
                <div className="grid grid-cols-3 gap-3">
                  <button type="button" onClick={() => incrementStat('ast')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-slate-600">Assist</span>
                    <span className="text-2xl font-black text-slate-800">{formData.ast}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('stl')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-slate-600">Steal</span>
                    <span className="text-2xl font-black text-slate-800">{formData.stl}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('blk')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-slate-600">Block</span>
                    <span className="text-2xl font-black text-slate-800">{formData.blk}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('to')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform">
                    <span className="text-xs font-bold text-slate-600">Turnover</span>
                    <span className="text-2xl font-black text-slate-800">{formData.to}</span>
                  </button>
                  <button type="button" onClick={() => incrementStat('pf')} className="bg-slate-50 border-2 border-slate-200 active:scale-95 active:bg-slate-100 rounded-2xl p-4 flex flex-col items-center gap-1 transition-transform col-span-2">
                    <span className="text-xs font-bold text-slate-600">Foul</span>
                    <span className="text-2xl font-black text-slate-800">{formData.pf}</span>
                  </button>
                </div>
              </div>

              {/* Undo */}
              <button 
                type="button" 
                onClick={undoLast}
                disabled={historyStack.length === 0}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border-2 border-slate-200 text-slate-600 font-bold disabled:opacity-40 active:bg-slate-50"
              >
                <Undo2 size={18} /> Undo Last Tap
              </button>
            </div>
          )}

          {/* ========== MANUAL MODE ========== */}
          {entryMode === 'manual' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-2xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold uppercase text-gray-500 tracking-wide">Shot Tracking</span>
                  <span className="text-xs bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full font-bold">{formData.pts} PTS</span>
                </div>
                {[{l:'Free Throw', m:'ftm', x:'ftmiss', a:'fta'}, {l:'2-Point FG', m:'fg2m', x:'fg2miss', a:'fg2a'}, {l:'3-Point FG', m:'fg3m', x:'fg3miss', a:'fg3a'}].map(row => (
                  <div key={row.m} className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-100">
                    <div className="w-20 font-bold text-gray-600 text-xs">{row.l}</div>
                    <div className="flex-1">
                      <span className="text-[10px] text-green-600 block uppercase font-bold">Made</span>
                      <input type="number" min="0" name={row.m} value={formData[row.m]} onChange={handleInput} className="w-full border-b-2 border-green-100 focus:border-green-500 outline-none py-1.5 font-bold text-xl text-center"/>
                    </div>
                    <div className="flex-1">
                      <span className="text-[10px] text-red-400 block uppercase font-bold">Missed</span>
                      <input type="number" min="0" name={row.x} value={formData[row.x]} onChange={handleInput} className="w-full border-b-2 border-red-100 focus:border-red-500 outline-none py-1.5 font-bold text-xl text-center text-red-500"/>
                    </div>
                    <div className="w-10 text-center">
                      <span className="text-[10px] text-gray-400 block uppercase">Att</span>
                      <div className="font-mono text-gray-500 mt-1.5 font-bold">{formData[row.a]}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3">
                 <div>
                   <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Off. Reb</label>
                   <input type="number" min="0" name="oreb" value={formData.oreb} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-center text-lg font-bold bg-white"/>
                 </div>
                 <div>
                   <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Def. Reb</label>
                   <input type="number" min="0" name="dreb" value={formData.dreb} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-center text-lg font-bold bg-white"/>
                 </div>
                 <div>
                   <label className="text-[11px] font-bold text-blue-500 uppercase tracking-wide">Total Reb</label>
                   <div className="w-full bg-blue-50 border border-blue-100 rounded-xl p-3 mt-1 text-center font-bold text-blue-700 text-lg">{formData.reb}</div>
                 </div>
              </div>
              
              <div className="grid grid-cols-5 gap-2">
                 {[{l:'AST',n:'ast'},{l:'STL',n:'stl'},{l:'BLK',n:'blk'},{l:'TO',n:'to'},{l:'PF',n:'pf'}].map(s => (
                   <div key={s.n}>
                     <label className="text-[10px] font-bold text-gray-500 uppercase block text-center">{s.l}</label>
                     <input type="number" min="0" name={s.n} value={formData[s.n]} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-2.5 mt-1 text-center font-bold text-lg bg-white"/>
                   </div>
                 ))}
              </div>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Game Video URL</label>
            <input type="url" name="videoUrl" value={formData.videoUrl} onChange={handleInput} placeholder="https://drive.google.com/..." className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-sm text-blue-600 bg-white"/>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Notes</label>
            <textarea rows="3" name="notes" value={formData.notes} onChange={handleInput} className="w-full border border-slate-200 rounded-xl p-3 mt-1 text-sm bg-white"/>
          </div>

          {/* Bottom Save button for extra convenience */}
          <button 
            type="submit" 
            className="w-full py-4 bg-orange-600 text-white font-bold rounded-2xl text-base shadow-lg active:bg-orange-700"
          >
            Save Game
          </button>
        </form>
      </div>
    );
  }

  // ========== MAIN APP VIEW ==========
  return (
    <div className="min-h-screen bg-slate-50 text-gray-800 font-sans pb-24 overflow-x-hidden">
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />

      {/* READ ONLY BANNER */}
      {isReadOnly && (
          <div className="bg-orange-600 text-white text-center py-2 text-sm font-bold flex items-center justify-center gap-2">
              <LinkIcon size={14}/> Viewing Shared Profile (Read Only)
              <a href="/" className="ml-4 underline text-white/80 font-normal">Create Your Own</a>
          </div>
      )}

      {/* APP BANNER IMAGE */}
      <div className="w-full bg-black">
        <img 
          src="/banner.jpg" 
          alt="HoopStats" 
          className="w-full h-auto object-cover max-h-28 sm:max-h-36"
        />
      </div>

      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex items-center gap-3">
                <div>
                {isEditingName && !isReadOnly ? (
                    <div className="flex items-center gap-2">
                        <input 
                        autoFocus 
                        className="font-bold text-lg w-32 border-b-2 border-orange-500 outline-none" 
                        value={playerName} 
                        onChange={(e) => setPlayerName(e.target.value)} 
                        onBlur={saveSharedName}
                        />
                        <button onClick={saveSharedName} className="bg-green-100 text-green-700 p-1 rounded-full"><Check size={16}/></button>
                    </div>
                ) : (
                    <h1 onClick={() => !isReadOnly && setIsEditingName(true)} className={`text-xl font-bold flex items-center gap-2 ${!isReadOnly && 'cursor-pointer'}`}>
                    {playerName} {!isReadOnly && <Edit2 size={12} className="text-gray-300"/>}
                    </h1>
                )}
                </div>
            </div>
            
            {!isReadOnly && (
              <button 
                onClick={openNewGame} 
                className="sm:hidden flex items-center gap-1.5 px-4 py-2.5 bg-orange-600 text-white rounded-xl text-sm font-bold shadow-md active:scale-95"
              >
                <Plus size={18}/> Add Game
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
             <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-1">
                 <select 
                   value={activeSeasonId} 
                   onChange={handleSeasonChange}
                   className="bg-transparent text-sm font-bold text-slate-700 outline-none px-2 py-1.5"
                 >
                     <option value="all_time" className="font-bold">Career Stats (All)</option>
                     {seasons.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                 </select>
                 
                 {!isReadOnly && (
                     <>
                        <button onClick={() => setIsSeasonModalOpen(true)} className="p-1.5 hover:bg-white rounded-lg shadow-sm text-slate-500" title="New Season">
                            <Plus size={14} />
                        </button>

                        {activeSeasonId !== 'all_time' && (
                            <>
                            <button onClick={handleRenameSeason} className="p-1.5 hover:bg-blue-100 text-slate-400 hover:text-blue-500 rounded-lg transition-colors" title="Rename Current Season">
                                <Pencil size={14} />
                            </button>
                            <button onClick={handleDeleteSeason} className="p-1.5 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded-lg transition-colors" title="Delete Current Season">
                                <Trash2 size={14} />
                            </button>
                            </>
                        )}
                     </>
                 )}
             </div>

            {!isReadOnly && (
                <>
                <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>
                
                <button onClick={printGameSheet} className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg" title="Print Game Sheet">
                    <Printer size={18} />
                </button>
                
                <button onClick={triggerImport} className="hidden sm:flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-sm font-bold"><Upload size={16}/> Import</button>
                <button onClick={exportCSV} className="hidden sm:flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-lg text-sm font-bold"><Download size={16}/> Export</button>
                <button onClick={openNewGame} className="hidden sm:flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-bold shadow-md active:scale-95 transition-transform"><Plus size={16}/> Add</button>
                
                <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>
                <button onClick={copyShareLink} className="p-2 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg" title="Share Profile">
                    <Share2 size={18} />
                </button>
                
                <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg" title="Sign Out">
                    <LogOut size={18} />
                </button>
                </>
            )}
            
            {isReadOnly && (
                 <button onClick={handleLogout} className="flex items-center gap-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold">
                    Exit View
                 </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 space-y-5">
        {!isReadOnly && (
            <div className="sm:hidden grid grid-cols-3 gap-2">
                <button onClick={triggerImport} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-xl text-xs font-bold"><Upload size={14}/> Import</button>
                <button onClick={exportCSV} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-100 rounded-xl text-xs font-bold"><Download size={14}/> Export</button>
                <button onClick={handleLogout} className="flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-100 text-red-500 rounded-xl text-xs font-bold"><LogOut size={14}/> Logout</button>
            </div>
        )}
        
        {!isReadOnly && (
            <div className="sm:hidden grid grid-cols-2 gap-2">
                <button onClick={printGameSheet} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-slate-50 text-slate-600 border border-slate-100 rounded-xl text-xs font-bold"><Printer size={14}/> Print Sheet</button>
                <button onClick={copyShareLink} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-orange-50 text-orange-700 border border-orange-100 rounded-xl text-xs font-bold"><Share2 size={14}/> Share</button>
            </div>
        )}

        {dataLoading ? (
            <div className="text-center py-10"><Loader2 className="animate-spin mx-auto text-orange-500"/></div>
        ) : stats ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-slate-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Games</div>
                <div className="text-2xl font-bold">{currentSeasonGames.length} <span className="text-xs text-gray-400 font-normal">({stats.record})</span></div>
             </div>
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-orange-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">PPG</div>
                <div className="text-2xl font-bold">{stats.avgs.ppg}</div>
             </div>
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-blue-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">RPG</div>
                <div className="text-2xl font-bold">{stats.avgs.rpg}</div>
             </div>
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-green-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">APG</div>
                <div className="text-2xl font-bold">{stats.avgs.apg}</div>
             </div>
             
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-purple-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Steals</div>
                <div className="text-2xl font-bold">{stats.avgs.spg}</div>
             </div>
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-red-400">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Turnovers</div>
                <div className="text-2xl font-bold">{stats.avgs.topg}</div>
             </div>
             <div className="bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-yellow-500">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Fouls</div>
                <div className="text-2xl font-bold">{stats.avgs.pfpg}</div>
             </div>
             
             <div className="col-span-2 md:col-span-1 bg-white p-3.5 rounded-2xl shadow-sm border-l-4 border-red-600 flex flex-col justify-center">
                <div className="flex items-center gap-2 mb-1 text-red-600"><Target size={12}/><span className="text-[10px] font-bold uppercase">Shooting</span></div>
                <div className="grid grid-cols-3 gap-2 text-center divide-x">
                   <div><div className="text-lg font-bold">{stats.avgs.ftPct}%</div><div className="text-[9px] uppercase text-gray-400">FT</div></div>
                   <div><div className="text-lg font-bold">{stats.avgs.fg2Pct}%</div><div className="text-[9px] uppercase text-gray-400">2PT</div></div>
                   <div><div className="text-lg font-bold">{stats.avgs.fg3Pct}%</div><div className="text-[9px] uppercase text-gray-400">3PT</div></div>
                </div>
             </div>
          </div>
        ) : (
          <div className="text-center p-8 bg-blue-50 text-blue-800 rounded-2xl">
              <Activity className="mx-auto mb-2 opacity-50"/>
              <p className="mb-4">No games in {seasons.find(s => s.id === activeSeasonId)?.name || 'this view'}.</p>
              <div className="text-sm text-blue-600 opacity-75">
                  <p>Check "Default Season" or Import CSV.</p>
              </div>
          </div>
        )}

        {/* ========== MOBILE CARD LIST (no horizontal scroll) ========== */}
        <div className="sm:hidden space-y-3">
          {sortedGames.map(g => (
            <div 
              key={g.id} 
              onClick={() => openEdit(g)}
              className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 active:bg-slate-50"
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-base">{g.opponent || 'Opponent'}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{g.date}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${g.result==='W'?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>
                    {g.result}
                  </span>
                  {g.score && <span className="text-xs text-gray-400">{g.score}</span>}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-orange-50 rounded-xl py-2">
                  <div className="text-lg font-black text-orange-600">{g.pts}</div>
                  <div className="text-[10px] text-orange-500 font-bold uppercase">PTS</div>
                </div>
                <div className="bg-blue-50 rounded-xl py-2">
                  <div className="text-lg font-black text-blue-600">{g.reb}</div>
                  <div className="text-[10px] text-blue-500 font-bold uppercase">REB</div>
                </div>
                <div className="bg-green-50 rounded-xl py-2">
                  <div className="text-lg font-black text-green-600">{g.ast}</div>
                  <div className="text-[10px] text-green-500 font-bold uppercase">AST</div>
                </div>
                <div className="bg-slate-50 rounded-xl py-2">
                  <div className="text-lg font-black text-slate-700">{g.stl}</div>
                  <div className="text-[10px] text-slate-500 font-bold uppercase">STL</div>
                </div>
              </div>

              <div className="flex justify-between items-center mt-3 text-xs text-gray-400">
                <div className="flex gap-3">
                  <span>FT {g.ftm}-{g.fta}</span>
                  <span>2PT {g.fg2m}-{g.fg2a}</span>
                  <span>3PT {g.fg3m}-{g.fg3a}</span>
                </div>
                <div className="flex items-center gap-2">
                  {g.videoUrl && (
                    <a 
                      href={g.videoUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-500 p-1"
                    >
                      <Video size={16} />
                    </a>
                  )}
                  {!isReadOnly && (
                    <button 
                      onClick={(e)=>{e.stopPropagation(); setGameToDelete(g.id)}} 
                      className="text-gray-300 hover:text-red-500 p-1"
                    >
                      <Trash2 size={16}/>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {sortedGames.length === 0 && !dataLoading && (
            <div className="text-center py-10 text-gray-400 text-sm">
              No games yet. Tap Add Game to start.
            </div>
          )}
        </div>

        {/* ========== DESKTOP TABLE (hidden on mobile) ========== */}
        <div className="hidden sm:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-gray-500 uppercase border-b border-slate-200">
              <tr>
                {[
                  {k:'date',l:'Date'},{k:'opponent',l:'Opp'},{k:'result',l:'W/L'},{k:'pts',l:'PTS'},
                  {k:'ftm',l:'FT'},{k:'fg2m',l:'2PT'},{k:'fg3m',l:'3PT'},
                  {k:'oreb',l:'ORB'},{k:'dreb',l:'DRB'},{k:'reb',l:'REB'},
                  {k:'ast',l:'AST'},{k:'stl',l:'STL'},{k:'blk',l:'BLK'},{k:'to',l:'TO'},{k:'pf',l:'PF'}
                ].map(c => (
                  <th key={c.k} className="px-3 py-3 whitespace-nowrap cursor-pointer hover:bg-slate-100" onClick={() => handleSort(c.k)}>
                    <div className="flex items-center gap-1">{c.l} {sortConfig.key===c.k && (sortConfig.direction==='ascending' ? <ChevronUp size={10}/> : <ChevronDown size={10}/>)}</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedGames.map(g => (
                <tr key={g.id} onClick={() => openEdit(g)} className="hover:bg-slate-50 cursor-pointer active:bg-slate-100">
                  <td className="px-3 py-3.5 font-medium whitespace-nowrap">{g.date}</td>
                  <td className="px-3 py-3.5 truncate max-w-[100px]">{g.opponent}</td>
                  <td className="px-3 py-3.5"><span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${g.result==='W'?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>{g.result}</span> <span className="text-[10px] text-gray-400">{g.score}</span></td>
                  <td className="px-3 py-3.5 font-bold">{g.pts}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.ftm}-{g.fta}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.fg2m}-{g.fg2a}</td>
                  <td className="px-3 py-3.5 text-xs font-mono text-gray-500">{g.fg3m}-{g.fg3a}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.oreb}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.dreb}</td>
                  <td className="px-3 py-3.5 font-bold text-blue-700 bg-blue-50">{g.reb}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.ast}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.stl}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.blk}</td>
                  <td className="px-3 py-3.5 text-gray-500">{g.to}</td>
                  <td className="px-3 py-3.5 font-bold text-gray-600">{g.pf}</td>
                  <td className="px-3 py-3.5 text-right flex items-center justify-end gap-2">
                    {g.videoUrl && (
                        <a 
                           href={g.videoUrl} 
                           target="_blank" 
                           rel="noreferrer"
                           onClick={(e) => e.stopPropagation()}
                           className="text-blue-500 hover:text-blue-700 p-1.5 bg-blue-50 rounded-lg"
                           title="Watch Game Video"
                        >
                           <Video size={16} />
                        </a>
                    )}
                    
                    {!isReadOnly && <button onClick={(e)=>{e.stopPropagation(); setGameToDelete(g.id)}} className="text-gray-300 hover:text-red-500 p-1"><Trash2 size={16}/></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {isSeasonModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
             <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
                 <h3 className="font-bold text-lg mb-4">Create New Season</h3>
                 <input 
                    autoFocus
                    type="text" 
                    placeholder="e.g. Summer League 2024"
                    className="w-full border rounded-xl p-3 mb-4"
                    value={newSeasonName}
                    onChange={(e) => setNewSeasonName(e.target.value)}
                 />
                 <div className="flex justify-end gap-2">
                     <button onClick={() => setIsSeasonModalOpen(false)} className="px-4 py-2.5 text-gray-600">Cancel</button>
                     <button onClick={handleCreateSeason} className="px-5 py-2.5 bg-orange-600 text-white rounded-xl font-bold">Create</button>
                 </div>
             </div>
          </div>
      )}

      {gameToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full">
             <h3 className="font-bold text-lg text-red-600 flex items-center gap-2"><Layout/> Delete Game?</h3>
             <p className="text-gray-600 my-4 text-sm">Are you sure? This cannot be undone.</p>
             <div className="flex justify-end gap-2">
               <button onClick={() => setGameToDelete(null)} className="px-4 py-2.5 text-gray-600 hover:bg-gray-100 rounded-xl">Cancel</button>
               <button onClick={deleteGame} className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold">Delete</button>
             </div>
           </div>
        </div>
      )}

      <div className="text-center text-[10px] text-gray-300 pb-4">v28.1 - Splash no crop</div>
    </div>
  );
};

const App = () => {
    return (
        <ErrorBoundary>
            <BasketballTrackerContent />
        </ErrorBoundary>
    );
};

export default App;