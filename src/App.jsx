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
  Video, LogOut, LogIn, Layout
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
  <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
    <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center space-y-6">
      <div className="bg-orange-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
        <Trophy size={40} className="text-orange-600" />
      </div>
      <div>
        <h1 className="text-3xl font-bold text-slate-800">HoopStats</h1>
        <p className="text-slate-500 mt-2">Track your game. Own your stats.</p>
      </div>
      
      <div className="border-t border-slate-100 pt-6">
        <button 
          onClick={onLogin} 
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 bg-slate-900 text-white p-4 rounded-xl font-bold hover:bg-slate-800 transition-all active:scale-95 shadow-lg disabled:opacity-70"
        >
          {loading ? <Loader2 className="animate-spin" /> : <LogIn size={20} />}
          Sign in with Google
        </button>
      </div>
      <p className="text-xs text-gray-400">Your data is private and saved to your account.</p>
    </div>
  </div>
);

const BasketballTrackerContent = () => {
  // --- State ---
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true); 
  const [loginLoading, setLoginLoading] = useState(false); 
  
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
  const [playerName, setPlayerName] = useState('Name'); // Default set to 'Name'
  const [isEditingName, setIsEditingName] = useState(false);

  // Form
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

        onAuthStateChanged(auth, (u) => {
          setUser(u);
          setAuthLoading(false);
        });

      } catch (e) {
        console.error("Init Error:", e);
        setAuthLoading(false);
      }
    };
    init();
  }, []);

  // --- 2. Data Sync (User Private Cloud) ---
  useEffect(() => {
    if (!user || !fb.current.db) {
        setAllGames([]);
        return;
    }
    
    setDataLoading(true);
    const { db } = fb.current;
    
    const q = query(collection(db, 'users', user.uid, 'games'));
    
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
      setDataLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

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
          setAllGames([]); 
      } catch (error) {
          console.error("Logout Failed", error);
      }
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
      if (!user || !fb.current.db) return null;
      return doc(fb.current.db, 'users', user.uid, 'games', docId);
  };

  // --- Actions ---

  const handleCreateSeason = async (e) => {
      e.preventDefault();
      if (!newSeasonName.trim() || !user) return;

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

  // --- NEW DELETE SEASON FEATURE ---
  const handleDeleteSeason = async () => {
      // 1. Safety check
      if (activeSeasonId === 'all_time') return;
      const seasonToDelete = seasons.find(s => s.id === activeSeasonId);
      if (!seasonToDelete) return;

      // 2. Confirm with user
      if (!window.confirm(`Are you sure you want to delete "${seasonToDelete.name}"?\n\nThis will remove the season from your list. Games will be hidden.`)) {
          return;
      }

      // 3. Remove from list
      const newSeasonList = seasons.filter(s => s.id !== activeSeasonId);
      
      // 4. Ensure there is always at least one season (create default if empty)
      if (newSeasonList.length === 0) {
          newSeasonList.push({ id: 'default', name: 'Default Season' });
      }

      // 5. Update Local State
      setSeasons(newSeasonList);
      setActiveSeasonId('all_time'); // Switch to safe view

      // 6. Update Database
      if (user) {
          const ref = getUserRef('_SEASONS_');
          await setDoc(ref, { 
              seasons: newSeasonList,
              activeSeasonId: 'all_time'
          }, { merge: true });
      }
  };

  const handleSeasonChange = async (e) => {
      const newId = e.target.value;
      setActiveSeasonId(newId);
      
      if (newId !== 'all_time') {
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

  const handleInput = (e) => {
    const { name, value, type } = e.target;
    const val = type === 'number' ? (value === '' ? 0 : parseFloat(value)) : value;
    
    setFormData(prev => {
      const next = { ...prev, [name]: val };
      if (['ftm','fg2m','fg3m'].includes(name)) next.pts = (next.ftm || 0) + (next.fg2m * 2 || 0) + (next.fg3m * 3 || 0);
      if (['oreb','dreb'].includes(name)) next.reb = (next.oreb || 0) + (next.dreb || 0);
      if (['ftm','ftmiss'].includes(name)) next.fta = (next.ftm || 0) + (next.ftmiss || 0);
      if (['fg2m','fg2miss'].includes(name)) next.fg2a = (next.fg2m || 0) + (next.fg2miss || 0);
      if (['fg3m','fg3miss'].includes(name)) next.fg3a = (next.fg3m || 0) + (next.fg3miss || 0);
      return next;
    });
  };

  const saveGame = async (e) => {
    e.preventDefault();
    if (!user) return;
    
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
        } catch (err) {
            console.error("Save Failed", err);
            alert("Save failed. Check connection.");
        }
    }
  };

  const deleteGame = async () => {
    if (!gameToDelete || !user) return;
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
    setEditingGame(g.id);
    let d = { ...initialFormState, ...g };
    if (!d.ftmiss) d.ftmiss = Math.max(0, (d.fta||0) - (d.ftm||0));
    if (!d.fg2miss) d.fg2miss = Math.max(0, (d.fg2a||0) - (d.fg2m||0));
    if (!d.fg3miss) d.fg3miss = Math.max(0, (d.fg3a||0) - (d.fg3m||0));
    setFormData(d);
    setIsModalOpen(true);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || !user) return;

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
      oreb: add(acc.oreb, g.oreb),