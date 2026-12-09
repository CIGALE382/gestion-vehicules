
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import './style.css';
import { supabase } from './lib/supabase';

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    async function loadVehicles() {
      setLoading(true);
      setError('');

      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('is_archived', false)
        .order('name');

      if (error) {
        setError(error.message);
      } else {
        setVehicles(data || []);
      }

      setLoading(false);
    }

    loadVehicles();
  }, [session]);

  async function handleLogin(event) {
    event.preventDefault();
    setError('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) setError(error.message);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setVehicles([]);
  }

  if (authLoading) {
    return <p style={{ padding: 30 }}>Chargement...</p>;
  }

  if (!session) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        background: '#f3f5f4',
        padding: 20
      }}>
        <form onSubmit={handleLogin} style={{
          background: 'white',
          padding: 35,
          borderRadius: 14,
          width: '100%',
          maxWidth: 400,
          boxShadow: '0 4px 20px #00000010'
        }}>
          <h1 style={{ color: '#173F35' }}>GESTION PARC</h1>
          <p>Connectez-vous à votre espace de gestion.</p>

          <label>Adresse e-mail</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            style={{ width: '100%', padding: 12, margin: '8px 0 18px' }}
          />

          <label>Mot de passe</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            style={{ width: '100%', padding: 12, margin: '8px 0 18px' }}
          />

          {error && (
            <p style={{ color: '#c0392b' }}>{error}</p>
          )}

          <button type="submit" style={{
            width: '100%',
            padding: 13,
            background: '#173F35',
            color: 'white',
            border: 0,
            borderRadius: 8,
            cursor: 'pointer'
          }}>
            Se connecter
          </button>
        </form>
      </div>
    );
  }

  const garageCount = vehicles.filter(
    vehicle => vehicle.is_in_garage
  ).length;

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>GESTION PARC</h2>
        <p>Mon entreprise</p>
        <nav>
          <div className="active">Tableau de bord</div>
          <div>Mes véhicules</div>
          <div>Contrôles quotidiens</div>
          <div>Contrôles hebdomadaires</div>
          <div>Anomalies</div>
          <div>Historique</div>
        </nav>
      </aside>

      <main className="content">
        <header>
          <div>
            <h1>Tableau de bord</h1>
            <p>Suivi et entretien de votre parc automobile</p>
          </div>
          <button onClick={handleLogout}>Déconnexion</button>
        </header>

        <section className="welcome">
          <h2>Bienvenue dans votre espace de gestion 👋</h2>
          <p>Retrouvez ici toutes les informations de votre flotte de véhicules.</p>
        </section>

        <section className="stats">
          <article>
            <span>Véhicules</span>
            <strong>{vehicles.length}</strong>
          </article>
          <article>
            <span>Contrôles du jour</span>
            <strong>0 / {vehicles.length}</strong>
          </article>
          <article>
            <span>Anomalies ouvertes</span>
            <strong>0</strong>
          </article>
          <article>
            <span>Véhicules au garage</span>
            <strong>{garageCount}</strong>
          </article>
        </section>

        <section className="panel">
          <h2>Mon parc automobile</h2>

          {loading && <p>Chargement des véhicules...</p>}

          {error && (
            <p style={{ color: '#c0392b' }}>
              Erreur : {error}
            </p>
          )}

          {!loading && !error && vehicles.length === 0 && (
            <p>Aucun véhicule trouvé.</p>
          )}

          {vehicles.map(vehicle => (
            <article key={vehicle.id} style={{
              padding: 15,
              marginTop: 12,
              border: '1px solid #e5e7eb',
              borderRadius: 10,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10
            }}>
              <div>
                <strong>{vehicle.name}</strong>
                <p>{vehicle.registration || 'Immatriculation non renseignée'}</p>
              </div>
              <div>
                {vehicle.vehicle_type === 'electrique' ? 'Électrique' : 'Thermique'}
                <p>{vehicle.is_in_garage ? '🔧 Au garage' : '🟢 Disponible'}</p>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
