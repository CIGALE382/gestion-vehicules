import React from 'react';
import ReactDOM from 'react-dom/client';
import './style.css';

function App() {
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
          <p>Retrouvez ici toutes les informations de votre flotte de véhicules.</p>
        </section>

        <section className="stats">
          <article>
            <span>Véhicules</span>
            <strong>7</strong>
          </article>
          <article>
            <span>Contrôles du jour</span>
            <strong>0 / 7</strong>
          </article>
          <article>
            <span>Anomalies ouvertes</span>
            <strong>0</strong>
          </article>
          <article>
            <span>Véhicules au garage</span>
            <strong>0</strong>
          </article>
        </section>

        <section className="panel">
          <h2>Mon parc automobile</h2>
          <p>Vos 7 véhicules seront bientôt affichés ici.</p>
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
