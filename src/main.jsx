
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import './style.css';
import { supabase } from './lib/supabase';

function App() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadVehicles() {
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
  }, []);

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
          <span>Administration</span>
        </header>

        <section className="welcome">
          <h2>Bienvenue dans votre espace de gestion 👋</h2>
          <p>
            Retrouvez ici toutes les informations de votre flotte de véhicules.
          </p>
        </section>

        <section className="stats">
          <article>
            <span>Véhicules</span>
            <strong>{loading ? '...' : vehicles.length}</strong>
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
            <strong>{loading ? '...' : garageCount}</strong>
          </article>
        </section>

        <section className="panel">
          <h2>Mon parc automobile</h2>

          {loading && <p>Chargement des véhicules...</p>}

          {error && (
            <p style={{ color: '#c0392b' }}>
              Erreur de connexion à Supabase : {error}
            </p>
          )}

          {!loading && !error && vehicles.length === 0 && (
            <p>Aucun véhicule trouvé dans la base de données.</p>
          )}

          {!loading && !error && vehicles.map(vehicle => (
            <article
              key={vehicle.id}
              style={{
                padding: '15px',
                marginTop: '12px',
                border: '1px solid #e5e7eb',
                borderRadius: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div>
                <strong>{vehicle.name}</strong>
                <p style={{ margin: '5px 0 0', color: '#777' }}>
                  {vehicle.registration || 'Immatriculation non renseignée'}
                </p>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span>
                  {vehicle.vehicle_type === 'electrique'
                    ? 'Électrique'
                    : 'Thermique'}
                </span>
                <p style={{ margin: '5px 0 0' }}>
                  {vehicle.is_in_garage ? '🔧 Au garage' : '🟢 Disponible'}
                </p>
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
