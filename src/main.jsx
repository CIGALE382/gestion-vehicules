import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import './style.css';
import { supabase } from './lib/supabase';

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [vehicles, setVehicles] = useState([]);
  const [page, setPage] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    name: '',
    registration: '',
    vehicle_type: 'thermique'
  });

  const [template, setTemplate] = useState(null);
  const [items, setItems] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [answers, setAnswers] = useState({});
  const [comments, setComments] = useState({});
  const [anomalies, setAnomalies] = useState([]);
  const [resolutionComments, setResolutionComments] = useState({});
  const [anomalyLoading, setAnomalyLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedInspection, setExpandedInspection] = useState(null);
  const [dashboardStats, setDashboardStats] = useState({ dailyVehicles: 0, openAnomalies: 0 });
  const [dailyCompletedVehicleIds, setDailyCompletedVehicleIds] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setSession(data?.session || null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      loadVehicles();
    } else {
      setVehicles([]);
    }
  }, [session]);

  useEffect(() => {
    if (session && page === 'dashboard') {
      loadDashboardStats();
    }
    if (session && (page === 'daily' || page === 'weekly')) {
      loadChecklist(page === 'daily' ? 'daily' : 'weekly');
    }
    if (session && page === 'anomalies') {
      loadAnomalies();
    }
    if (session && page === 'history') {
      loadHistory();
    }
  }, [session, page]);

  async function loadVehicles() {
    setLoading(true);
    setError('');

    const { data, error: vehiclesError } = await supabase
      .from('vehicles')
      .select('*')
      .eq('is_archived', false)
      .order('name');

    if (vehiclesError) {
      setError(vehiclesError.message);
    } else {
      setVehicles(data || []);
    }

    setLoading(false);
  }

  async function loadChecklist(frequency) {
    setChecklistLoading(true);
    setError('');
    setSuccess('');
    setTemplate(null);
    setItems([]);
    setAnswers({});
    setComments({});
    setSelectedVehicle('');

    const { data: templateData, error: templateError } = await supabase
      .from('checklist_templates')
      .select('*')
      .eq('frequency', frequency)
      .eq('is_active', true)
      .maybeSingle();

    if (templateError) {
      setError(templateError.message);
      setChecklistLoading(false);
      return;
    }

    if (!templateData) {
      setError('Aucun modèle de contrôle actif trouvé.');
      setChecklistLoading(false);
      return;
    }

    setTemplate(templateData);

    const { data: itemsData, error: itemsError } = await supabase
      .from('checklist_items')
      .select('*')
      .eq('template_id', templateData.id)
      .eq('is_active', true)
      .order('position');

    if (itemsError) {
      setError(itemsError.message);
    } else {
      setItems(itemsData || []);
    }

    setChecklistLoading(false);
  }

  async function loadDashboardStats() {
    setDashboardLoading(true);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const { data: todayInspections, error: todayError } = await supabase
      .from('inspections')
      .select('vehicle_id')
      .eq('frequency', 'daily')
      .gte('performed_at', todayStart.toISOString())
      .lt('performed_at', tomorrowStart.toISOString());

    const { count: openAnomalies, error: anomalyError } = await supabase
      .from('anomalies')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open');

    if (todayError || anomalyError) {
      setError(todayError?.message || anomalyError?.message || 'Impossible de charger les indicateurs.');
    } else {
      const completedVehicleIds = new Set((todayInspections || []).map(row => row.vehicle_id).filter(Boolean));
      setDashboardStats({
        dailyVehicles: completedVehicleIds.size,
        openAnomalies: openAnomalies || 0
      });
      setDailyCompletedVehicleIds([...completedVehicleIds]);
    }

    setDashboardLoading(false);
  }

  async function loadAnomalies() {
    setAnomalyLoading(true);
    setError('');

    const { data, error: anomaliesError } = await supabase
      .from('anomalies')
      .select('*')
      .order('reported_at', { ascending: false });

    if (anomaliesError) {
      setError(anomaliesError.message);
      setAnomalies([]);
    } else {
      setAnomalies(data || []);
    }

    setAnomalyLoading(false);
  }

  async function loadHistory() {
    setHistoryLoading(true);
    setError('');

    const { data: inspectionsData, error: inspectionsError } = await supabase
      .from('inspections')
      .select('*')
      .order('performed_at', { ascending: false });

    if (inspectionsError) {
      setError(inspectionsError.message);
      setHistory([]);
      setHistoryLoading(false);
      return;
    }

    const inspections = inspectionsData || [];
    if (inspections.length === 0) {
      setHistory([]);
      setHistoryLoading(false);
      return;
    }

    const vehicleIds = [...new Set(inspections.map(row => row.vehicle_id).filter(Boolean))];
    const inspectionIds = inspections.map(row => row.id);

    const { data: vehicleData, error: vehicleError } = await supabase
      .from('vehicles')
      .select('id, name, registration')
      .in('id', vehicleIds);

    const { data: answerData, error: answerError } = await supabase
      .from('inspection_answers')
      .select('*')
      .in('inspection_id', inspectionIds);

    if (vehicleError || answerError) {
      setError(vehicleError?.message || answerError?.message);
      setHistory([]);
      setHistoryLoading(false);
      return;
    }

    const answerRows = answerData || [];
    const itemIds = [...new Set(answerRows.map(row => row.item_id).filter(Boolean))];
    let itemData = [];

    if (itemIds.length > 0) {
      const { data, error: itemError } = await supabase
        .from('checklist_items')
        .select('id, label, position')
        .in('id', itemIds);

      if (itemError) {
        setError(itemError.message);
        setHistory([]);
        setHistoryLoading(false);
        return;
      }
      itemData = data || [];
    }

    const vehicleMap = Object.fromEntries((vehicleData || []).map(row => [row.id, row]));
    const itemMap = Object.fromEntries(itemData.map(row => [row.id, row]));
    const answersByInspection = {};

    answerRows.forEach(row => {
      if (!answersByInspection[row.inspection_id]) answersByInspection[row.inspection_id] = [];
      answersByInspection[row.inspection_id].push({
        ...row,
        item: itemMap[row.item_id]
      });
    });

    setHistory(inspections.map(row => ({
      ...row,
      vehicle: vehicleMap[row.vehicle_id],
      answers: (answersByInspection[row.id] || []).sort(
        (a, b) => (a.item?.position ?? 0) - (b.item?.position ?? 0)
      )
    })));
    setHistoryLoading(false);
  }

  async function resolveAnomaly(anomaly) {
    setError('');
    setSuccess('');

    const { error: updateError } = await supabase
      .from('anomalies')
      .update({
        status: 'resolved',
        resolved_at: new Date().toISOString(),
        resolution_comment: resolutionComments[anomaly.id]?.trim() || null
      })
      .eq('id', anomaly.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setSuccess('Anomalie marquée comme résolue.');
    await loadAnomalies();
  }

  async function handleLogin(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    const identifiant = email.trim();
    const loginEmail = identifiant.toLowerCase() === 'johnny'
      ? 'johnny@gestion-vehicules.local'
      : identifiant;

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password
    });

    if (loginError) {
      setError('Identifiant ou mot de passe incorrect.');
    }
    setLoading(false);
  }

  async function handleLogout() {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) setError(logoutError.message);
    setVehicles([]);
    setPage('dashboard');
  }

  async function saveVehicle(event) {
    event.preventDefault();
    setError('');

    const vehicleData = {
      name: form.name.trim(),
      registration: form.registration.trim() || null,
      vehicle_type: form.vehicle_type
    };

    let result;

    if (editing) {
      result = await supabase
        .from('vehicles')
        .update(vehicleData)
        .eq('id', editing.id);
    } else {
      result = await supabase
        .from('vehicles')
        .insert(vehicleData);
    }

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setShowForm(false);
    setEditing(null);
    setForm({ name: '', registration: '', vehicle_type: 'thermique' });
    setSuccess(editing ? 'Véhicule modifié.' : 'Véhicule ajouté.');
    await loadVehicles();
  }

  function openEdit(vehicle) {
    setEditing(vehicle);
    setForm({
      name: vehicle.name || '',
      registration: vehicle.registration || '',
      vehicle_type: vehicle.vehicle_type || 'thermique'
    });
    setShowForm(true);
    setError('');
    setSuccess('');
  }

  function openAdd() {
    setEditing(null);
    setForm({ name: '', registration: '', vehicle_type: 'thermique' });
    setShowForm(true);
    setError('');
    setSuccess('');
  }

  async function toggleGarage(vehicle) {
    setError('');
    setSuccess('');

    const newValue = !vehicle.is_in_garage;

    const { error: updateError } = await supabase
      .from('vehicles')
      .update({
        is_in_garage: newValue,
        garage_since: newValue ? new Date().toISOString() : null
      })
      .eq('id', vehicle.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setSuccess(
        newValue
          ? `${vehicle.name} est maintenant au garage.`
          : `${vehicle.name} est de nouveau disponible.`
      );
      await loadVehicles();
    }
  }

  async function archiveVehicle(vehicle) {
    const confirmed = window.confirm(
      `Archiver le véhicule ${vehicle.name} ? Son historique sera conservé.`
    );

    if (!confirmed) return;

    const { error: archiveError } = await supabase
      .from('vehicles')
      .update({ is_archived: true })
      .eq('id', vehicle.id);

    if (archiveError) {
      setError(archiveError.message);
    } else {
      setSuccess(`${vehicle.name} a été archivé.`);
      await loadVehicles();
    }
  }

  async function saveInspection(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedVehicle) {
      setError('Sélectionne un véhicule.');
      return;
    }

    if (!template || items.length === 0) {
      setError('Aucun point de contrôle disponible.');
      return;
    }

    const unanswered = items.filter(item => !answers[item.id]);

    if (unanswered.length > 0) {
      setError(`Il reste ${unanswered.length} point(s) de contrôle sans réponse.`);
      return;
    }

    setLoading(true);

    const frequency = page === 'daily' ? 'daily' : 'weekly';

    const { data: inspection, error: inspectionError } = await supabase
      .from('inspections')
      .insert({
        vehicle_id: selectedVehicle,
        template_id: template.id,
        frequency,
        performed_by: session.user.id
      })
      .select()
      .single();

    if (inspectionError) {
      setError(inspectionError.message);
      setLoading(false);
      return;
    }

    const answerRows = items.map(item => ({
      inspection_id: inspection.id,
      item_id: item.id,
      answer: answers[item.id],
      comment: comments[item.id]?.trim() || null
    }));

    const { error: answersError } = await supabase
      .from('inspection_answers')
      .insert(answerRows);

    if (answersError) {
      setError(
        `Le contrôle a été créé, mais les réponses n'ont pas toutes été enregistrées : ${answersError.message}`
      );
      setLoading(false);
      return;
    }

    const vehicle = vehicles.find(v => v.id === selectedVehicle);

    setSuccess(
      `Contrôle ${frequency === 'daily' ? 'quotidien' : 'hebdomadaire'} enregistré pour ${vehicle?.name || 'le véhicule'}.`
    );

    setAnswers({});
    setComments({});
    setSelectedVehicle('');
    setLoading(false);
  }

  if (authLoading) return <p>Chargement...</p>;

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
          maxWidth: 400
        }}>
          <h1 style={{ color: '#173F35' }}>GESTION PARC</h1>
          <p>Connectez-vous à votre espace de gestion.</p>

          <label>Adresse e-mail ou identifiant</label>
          <input
            type="text"
            autoComplete="username"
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

          {error && <p style={{ color: '#c0392b' }}>{error}</p>}

          <button type="submit" disabled={loading}>Se connecter</button>
        </form>
      </div>
    );
  }

  const garageCount = vehicles.filter(v => v.is_in_garage).length;

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>GESTION PARC</h2>
        <p>Mon entreprise</p>
        <nav>
          <div
            className={page === 'dashboard' ? 'active' : ''}
            onClick={() => { setPage('dashboard'); setShowForm(false); setError(''); setSuccess(''); }}
          >
            Tableau de bord
          </div>

          <div
            className={page === 'vehicles' ? 'active' : ''}
            onClick={() => { setPage('vehicles'); setShowForm(false); setError(''); setSuccess(''); }}
          >
            Mes véhicules
          </div>

          <div
            className={page === 'daily' ? 'active' : ''}
            onClick={() => { setPage('daily'); setShowForm(false); }}
          >
            Contrôles quotidiens
          </div>

          <div
            className={page === 'weekly' ? 'active' : ''}
            onClick={() => { setPage('weekly'); setShowForm(false); }}
          >
            Contrôles hebdomadaires
          </div>

          <div
            className={page === 'anomalies' ? 'active' : ''}
            onClick={() => { setPage('anomalies'); setShowForm(false); setError(''); setSuccess(''); }}
          >
            Anomalies
          </div>
          <div
            className={page === 'history' ? 'active' : ''}
            onClick={() => { setPage('history'); setShowForm(false); setError(''); setSuccess(''); }}
          >
            Historique
          </div>
        </nav>
      </aside>

      <main className="content">
        <header>
          <div>
            <h1>
              {page === 'dashboard' && 'Tableau de bord'}
              {page === 'vehicles' && 'Mes véhicules'}
              {page === 'daily' && 'Contrôles quotidiens'}
              {page === 'weekly' && 'Contrôles hebdomadaires'}
              {page === 'anomalies' && 'Suivi des anomalies'}
              {page === 'history' && 'Historique des contrôles'}
            </h1>
            <p>Suivi et entretien de votre parc automobile</p>
          </div>
          <button onClick={handleLogout}>Déconnexion</button>
        </header>

        {error && (
          <p style={{
            color: '#c0392b',
            background: '#fff0f0',
            padding: 12,
            borderRadius: 8
          }}>
            {error}
          </p>
        )}

        {success && (
          <p style={{
            color: '#176b42',
            background: '#eaf7ef',
            padding: 12,
            borderRadius: 8
          }}>
            {success}
          </p>
        )}

        {page === 'dashboard' && (
          <>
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
                <strong>{dashboardLoading ? '…' : `${dashboardStats.dailyVehicles} / ${vehicles.length}`}</strong>
              </article>
              <article>
                <span>Anomalies ouvertes</span>
                <strong>{dashboardLoading ? '…' : dashboardStats.openAnomalies}</strong>
              </article>
              <article>
                <span>Véhicules au garage</span>
                <strong>{garageCount}</strong>
              </article>
            </section>

            {!dashboardLoading && (
              <section className="panel" style={{ marginTop: 20 }}>
                <h2>Contrôles quotidiens à effectuer</h2>
                {vehicles.filter(vehicle =>
                  !vehicle.is_in_garage && !dailyCompletedVehicleIds.includes(vehicle.id)
                ).length === 0 ? (
                  <p style={{ color: '#176b42' }}>
                    Tous les véhicules disponibles ont effectué leur contrôle quotidien.
                  </p>
                ) : (
                  <>
                    <p>Les véhicules suivants n'ont pas encore été contrôlés aujourd'hui :</p>
                    {vehicles
                      .filter(vehicle =>
                        !vehicle.is_in_garage && !dailyCompletedVehicleIds.includes(vehicle.id)
                      )
                      .map(vehicle => (
                        <article key={vehicle.id} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 12,
                          padding: 12,
                          marginTop: 10,
                          border: '1px solid #e5e7eb',
                          borderRadius: 8
                        }}>
                          <div>
                            <strong>{vehicle.name}</strong>
                            {vehicle.registration && (
                              <span style={{ color: '#777', marginLeft: 8 }}>
                                {vehicle.registration}
                              </span>
                            )}
                          </div>
                          <button type="button" onClick={() => setPage('daily')}>
                            Effectuer le contrôle
                          </button>
                        </article>
                      ))}
                  </>
                )}
                {vehicles.filter(vehicle => vehicle.is_in_garage).length > 0 && (
                  <p style={{ color: '#777', fontSize: 13, marginTop: 14 }}>
                    Véhicules au garage non concernés :
                    {' '}
                    {vehicles.filter(vehicle => vehicle.is_in_garage).map(vehicle => vehicle.name).join(', ')}.
                  </p>
                )}
              </section>
            )}
          </>
        )}

        {page === 'vehicles' && (
          <section className="panel">
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12
            }}>
              <h2>Mon parc automobile</h2>
              <button onClick={openAdd}>+ Ajouter un véhicule</button>
            </div>

            {showForm && (
              <form onSubmit={saveVehicle} style={{
                background: '#f5f7f6',
                padding: 20,
                borderRadius: 10,
                marginTop: 20
              }}>
                <h3>{editing ? 'Modifier le véhicule' : 'Nouveau véhicule'}</h3>

                <label>Nom du véhicule</label>
                <input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  required
                  placeholder="Ex : VL 08"
                  style={{ display: 'block', width: '100%', padding: 10, margin: '8px 0 15px' }}
                />

                <label>Immatriculation</label>
                <input
                  value={form.registration}
                  onChange={e => setForm({ ...form, registration: e.target.value })}
                  placeholder="Ex : AB-123-CD"
                  style={{ display: 'block', width: '100%', padding: 10, margin: '8px 0 15px' }}
                />

                <label>Motorisation</label>
                <select
                  value={form.vehicle_type}
                  onChange={e => setForm({ ...form, vehicle_type: e.target.value })}
                  style={{ display: 'block', width: '100%', padding: 10, margin: '8px 0 15px' }}
                >
                  <option value="thermique">Thermique</option>
                  <option value="electrique">Électrique</option>
                </select>

                <button type="submit" disabled={loading}>
                  {editing ? 'Enregistrer les modifications' : 'Ajouter le véhicule'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditing(null); }}
                  style={{ marginLeft: 10 }}
                >
                  Annuler
                </button>
              </form>
            )}

            {loading && <p>Chargement des véhicules...</p>}

            {vehicles.map(vehicle => (
              <article key={vehicle.id} style={{
                padding: 18,
                marginTop: 14,
                border: '1px solid #e5e7eb',
                borderRadius: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12
              }}>
                <div>
                  <strong>{vehicle.name}</strong>
                  <p style={{ margin: '5px 0', color: '#777' }}>
                    {vehicle.registration || 'Immatriculation non renseignée'}
                  </p>
                  <span>{vehicle.vehicle_type === 'electrique' ? 'Électrique' : 'Thermique'}</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button onClick={() => toggleGarage(vehicle)}>
                    {vehicle.is_in_garage ? 'Remettre disponible' : 'Mettre au garage'}
                  </button>
                  <button onClick={() => openEdit(vehicle)}>Modifier</button>
                  <button onClick={() => archiveVehicle(vehicle)}>Archiver</button>
                </div>

                <p style={{ width: '100%', margin: 0 }}>
                  {vehicle.is_in_garage ? '🔧 Au garage' : '🟢 Disponible'}
                </p>
              </article>
            ))}
          </section>
        )}

        {page === 'anomalies' && (
          <section className="panel">
            <h2>Suivi des anomalies</h2>
            <p>Retrouve ici les anomalies signalées lors des contrôles des véhicules.</p>

            {anomalyLoading && <p>Chargement des anomalies...</p>}

            {!anomalyLoading && anomalies.length === 0 && (
              <p>Aucune anomalie enregistrée pour le moment.</p>
            )}

            {anomalies.map(anomaly => {
              const vehicle = vehicles.find(v => v.id === anomaly.vehicle_id);
              const isOpen = anomaly.status === 'open';

              return (
                <article key={anomaly.id} style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: 10,
                  padding: 18,
                  marginTop: 14
                }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10
                  }}>
                    <strong>{vehicle?.name || 'Véhicule inconnu'}</strong>
                    <span style={{
                      color: isOpen ? '#b45309' : '#176b42',
                      background: isOpen ? '#fff7ed' : '#eaf7ef',
                      padding: '5px 10px',
                      borderRadius: 20,
                      fontSize: 13
                    }}>
                      {isOpen ? 'À traiter' : 'Résolue'}
                    </span>
                  </div>

                  <p style={{ marginBottom: 8 }}>
                    <strong>Description :</strong> {anomaly.description || 'Aucune description'}
                  </p>
                  <p style={{ color: '#777', fontSize: 13, margin: '6px 0' }}>
                    Signalée le : {anomaly.reported_at
                      ? new Date(anomaly.reported_at).toLocaleString('fr-FR')
                      : 'Date non renseignée'}
                  </p>

                  {!isOpen && (
                    <>
                      <p style={{ color: '#777', fontSize: 13, margin: '6px 0' }}>
                        Résolue le : {anomaly.resolved_at
                          ? new Date(anomaly.resolved_at).toLocaleString('fr-FR')
                          : 'Date non renseignée'}
                      </p>
                      {anomaly.resolution_comment && (
                        <p><strong>Commentaire de résolution :</strong> {anomaly.resolution_comment}</p>
                      )}
                    </>
                  )}

                  {isOpen && (
                    <div style={{ marginTop: 14 }}>
                      <label>Commentaire de résolution (facultatif)</label>
                      <textarea
                        value={resolutionComments[anomaly.id] || ''}
                        onChange={e => setResolutionComments({
                          ...resolutionComments,
                          [anomaly.id]: e.target.value
                        })}
                        rows={2}
                        placeholder="Ex. : pneu remplacé, feu réparé..."
                        style={{
                          display: 'block',
                          width: '100%',
                          padding: 10,
                          marginTop: 8,
                          marginBottom: 10
                        }}
                      />
                      <button onClick={() => resolveAnomaly(anomaly)}>
                        Marquer comme résolue
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {page === 'history' && (
          <section className="panel">
            <h2>Historique des contrôles</h2>
            <p>Retrouve les contrôles déjà réalisés et consulte le détail de chaque réponse.</p>

            {historyLoading && <p>Chargement de l'historique...</p>}

            {!historyLoading && history.length === 0 && (
              <p>Aucun contrôle enregistré pour le moment.</p>
            )}

            {history.map(inspection => {
              const isExpanded = expandedInspection === inspection.id;
              const frequencyLabel = inspection.frequency === 'daily' ? 'Contrôle quotidien' : 'Contrôle hebdomadaire';
              return (
                <article key={inspection.id} style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: 10,
                  padding: 16,
                  marginTop: 14
                }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12
                  }}>
                    <div>
                      <strong>{inspection.vehicle?.name || 'Véhicule inconnu'}</strong>
                      {inspection.vehicle?.registration && (
                        <span style={{ color: '#777', marginLeft: 8 }}>{inspection.vehicle.registration}</span>
                      )}
                      <p style={{ margin: '6px 0 0', color: '#777', fontSize: 13 }}>
                        {inspection.performed_at
                          ? new Date(inspection.performed_at).toLocaleString('fr-FR')
                          : 'Date non renseignée'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span>{frequencyLabel}</span>
                      <button type="button" onClick={() => setExpandedInspection(isExpanded ? null : inspection.id)}>
                        {isExpanded ? 'Masquer le détail' : 'Voir le détail'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div style={{ marginTop: 16, borderTop: '1px solid #eee', paddingTop: 12 }}>
                      {inspection.answers.length === 0 && <p>Aucune réponse enregistrée pour ce contrôle.</p>}
                      {inspection.answers.map((answer, index) => {
                        const answerLabel = answer.answer === 'ok'
                          ? 'Conforme'
                          : answer.answer === 'anomaly'
                            ? 'Anomalie'
                            : answer.answer === 'not_applicable'
                              ? 'Non applicable'
                              : answer.answer;
                        return (
                          <div key={answer.id || `${inspection.id}-${index}`} style={{
                            padding: '10px 0',
                            borderBottom: '1px solid #f0f0f0'
                          }}>
                            <strong>{answer.item?.label || 'Point de contrôle'}</strong>
                            <p style={{ margin: '5px 0', color: answer.answer === 'anomaly' ? '#b45309' : '#555' }}>
                              {answerLabel}
                            </p>
                            {answer.comment && <p style={{ margin: '5px 0', color: '#777' }}>Commentaire : {answer.comment}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {(page === 'daily' || page === 'weekly') && (
          <section className="panel">
            <h2>
              Effectuer un contrôle {page === 'daily' ? 'quotidien' : 'hebdomadaire'}
            </h2>
            <p>Les réponses doivent être renseignées pour chaque point.</p>

            {checklistLoading && <p>Chargement de la liste de contrôle...</p>}

            {!checklistLoading && template && (
              <form onSubmit={saveInspection}>
                <label><strong>Véhicule à contrôler</strong></label>
                <select
                  value={selectedVehicle}
                  onChange={e => setSelectedVehicle(e.target.value)}
                  required
                  style={{
                    display: 'block',
                    width: '100%',
                    maxWidth: 450,
                    padding: 12,
                    margin: '10px 0 25px'
                  }}
                >
                  <option value="">Sélectionner un véhicule</option>
                  {vehicles.filter(v => !v.is_in_garage).map(vehicle => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.name} {vehicle.registration ? `– ${vehicle.registration}` : ''}
                    </option>
                  ))}
                </select>

                {vehicles.length > 0 && vehicles.every(v => v.is_in_garage) && (
                  <p>Tous les véhicules sont actuellement au garage.</p>
                )}

                {items.map((item, index) => (
                  <article key={item.id} style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: 10,
                    padding: 16,
                    marginBottom: 14
                  }}>
                    <strong>{index + 1}. {item.label}</strong>

                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 16,
                      marginTop: 14
                    }}>
                      <label>
                        <input
                          type="radio"
                          name={`answer-${item.id}`}
                          checked={answers[item.id] === 'ok'}
                          onChange={() => setAnswers({
                            ...answers,
                            [item.id]: 'ok'
                          })}
                        />
                        {' '}Conforme
                      </label>

                      <label>
                        <input
                          type="radio"
                          name={`answer-${item.id}`}
                          checked={answers[item.id] === 'anomaly'}
                          onChange={() => setAnswers({
                            ...answers,
                            [item.id]: 'anomaly'
                          })}
                        />
                        {' '}Anomalie
                      </label>

                      <label>
                        <input
                          type="radio"
                          name={`answer-${item.id}`}
                          checked={answers[item.id] === 'not_applicable'}
                          onChange={() => setAnswers({
                            ...answers,
                            [item.id]: 'not_applicable'
                          })}
                        />
                        {' '}Non applicable
                      </label>
                    </div>

                    {answers[item.id] === 'anomaly' && (
                      <div style={{ marginTop: 12 }}>
                        <label>Précisions sur l'anomalie</label>
                        <textarea
                          value={comments[item.id] || ''}
                          onChange={e => setComments({
                            ...comments,
                            [item.id]: e.target.value
                          })}
                          placeholder="Décris l'anomalie constatée..."
                          rows={3}
                          style={{
                            display: 'block',
                            width: '100%',
                            padding: 10,
                            marginTop: 8
                          }}
                        />
                      </div>
                    )}
                  </article>
                ))}

                <button type="submit" disabled={loading || items.length === 0}>
                  {loading ? 'Enregistrement...' : 'Valider le contrôle'}
                </button>
              </form>
            )}

            {!checklistLoading && items.length === 0 && !error && (
              <p>Aucun point de contrôle n'a été trouvé.</p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
