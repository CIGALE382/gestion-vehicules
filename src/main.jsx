import React, { useEffect, useState } from 'react';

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
