"use client";

import { useState, useEffect } from 'react';

function emptyMenu() {
  return { title: '', subtitle: '', style: {}, sections: [], notes: '' };
}

export default function HomePage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [menu, setMenu] = useState(null);
  const [jsonText, setJsonText] = useState('');
  const [openSections, setOpenSections] = useState({});
  const [loading, setLoading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderUrl, setRenderUrl] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (menu) setJsonText(JSON.stringify(menu, null, 2));
  }, [menu]);

  const handleFileChange = (event) => {
    setError('');
    setSuccess('');
    const selected = event.target.files?.[0] || null;
    setFile(selected);
    if (selected) setPreview(URL.createObjectURL(selected));
    else setPreview('');
  };

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleSubmit = async (event) => {
    event?.preventDefault?.();
    setError('');
    setSuccess('');
    setMenu(null);

    if (!file) {
      setError('Please choose an image file first.');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await fetch('/api/extract', { method: 'POST', body: formData });
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setMenu(data.result || emptyMenu());
      setSuccess('Menu extracted. Edit items below.');
    } catch (err) {
      setError(err.message || 'Unexpected error.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    setError('');
    setSuccess('');
    try {
      await navigator.clipboard.writeText(jsonText);
      setSuccess('JSON copied to clipboard.');
    } catch (err) {
      setError('Could not copy JSON.');
    }
  };

  const loadJsonToEditor = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setMenu(parsed);
      setSuccess('Loaded JSON into editor.');
    } catch (err) {
      setError('Invalid JSON.');
    }
  };

  const syncToJson = () => setJsonText(JSON.stringify(menu || emptyMenu(), null, 2));

  const downloadJson = () => {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (menu?.title || 'menu').replace(/\s+/g, '_') + '.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRender = async () => {
    if (!menu) {
      setError('Nothing to render yet.');
      return;
    }

    setError('');
    setSuccess('');
    setRenderUrl('');
    setRendering(true);

    try {
      const response = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menu }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || 'Render request failed.');
      }

      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setRenderUrl(data.image || '');
      setSuccess('Final image generated.');
    } catch (err) {
      setError(err.message || 'Could not render image.');
    } finally {
      setRendering(false);
    }
  };

  const downloadRender = () => {
    if (!renderUrl) return;
    const a = document.createElement('a');
    a.href = renderUrl;
    a.download = (menu?.title || 'final-menu-render').replace(/\s+/g, '_') + '.png';
    a.click();
  };

  const toggleSection = (idx) => setOpenSections((s) => ({ ...s, [idx]: !s[idx] }));

  const addSection = () => setMenu((m) => {
    const next = { ...(m || emptyMenu()) };
    next.sections = [...(next.sections || []), { name: 'New Section', description: '', items: [] }];
    return next;
  });

  const removeSection = (idx) => setMenu((m) => {
    const next = { ...m };
    next.sections = (next.sections || []).filter((_, i) => i !== idx);
    return next;
  });

  const addItem = (sectionIdx) => setMenu((m) => {
    const next = { ...m };
    next.sections = (next.sections || []).map((s, i) =>
      i === sectionIdx ? { ...s, items: [...(s.items || []), { name: 'New Item', prices: ['', '', ''], description: '' }] } : s
    );
    return next;
  });

  const removeItem = (sectionIdx, itemIdx) => setMenu((m) => {
    const next = { ...m };
    next.sections = (next.sections || []).map((s, i) =>
      i === sectionIdx ? { ...s, items: (s.items || []).filter((_, j) => j !== itemIdx) } : s
    );
    return next;
  });

  const addPriceOption = (sectionIdx, itemIdx) => setMenu((m) => {
    const next = JSON.parse(JSON.stringify(m || emptyMenu()));
    const item = next.sections?.[sectionIdx]?.items?.[itemIdx];
    if (item) {
      if (!Array.isArray(item.prices)) {
        const basePrice = item.price || '';
        item.prices = basePrice ? [basePrice, ''] : ['', ''];
        delete item.price;
      } else {
        item.prices.push('');
      }
    }
    return next;
  });

  const removePriceOption = (sectionIdx, itemIdx, priceIdx) => setMenu((m) => {
    const next = JSON.parse(JSON.stringify(m || emptyMenu()));
    const item = next.sections?.[sectionIdx]?.items?.[itemIdx];
    if (item && Array.isArray(item.prices)) {
      item.prices = item.prices.filter((_, pidx) => pidx !== priceIdx);
      if (item.prices.length === 1) {
        item.price = item.prices[0] || '';
        delete item.prices;
      }
    }
    return next;
  });

  const updatePriceOption = (sectionIdx, itemIdx, priceIdx, value) => setMenu((m) => {
    const next = JSON.parse(JSON.stringify(m || emptyMenu()));
    const item = next.sections?.[sectionIdx]?.items?.[itemIdx];
    if (item) {
      if (!Array.isArray(item.prices)) {
        item.prices = [item.price || '', '', ''];
        delete item.price;
      }
      item.prices[priceIdx] = value;
    }
    return next;
  });

  const updateField = (path, value) => {
    setMenu((m) => {
      const next = JSON.parse(JSON.stringify(m || emptyMenu()));
      let cur = next;
      for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]];
      cur[path[path.length - 1]] = value;
      return next;
    });
  };

  return (
    <main className="container">
      <section className="hero">
        <h1>Menu Editor</h1>
        <p>Upload a menu image, extract its content & style, then edit in a simple UI.</p>
      </section>

      <section className="notes">
        <h2>How to use</h2>
        <ol>
          <li>Upload the menu image and verify the preview to confirm it’s the right menu.</li>
          <li>Click <strong>Extract menu JSON</strong> to parse and edit the content.</li>
          <li>Edit items inline in the left panel (sections are collapsible).</li>
          <li>Use the item price controls to add multiple combo prices.</li>
          <li>When ready, click <strong>Generate final image</strong> to send the edited JSON to OpenAI.</li>
        </ol>
      </section>

      <form className="card" onSubmit={handleSubmit}>
        <label className="upload-label">
          Menu image upload
          <input type="file" accept="image/*" onChange={handleFileChange} />
        </label>

        <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
          <button type="submit" className="button" disabled={loading}>{loading ? 'Extracting…' : 'Extract menu JSON'}</button>
          <button type="button" className="button" onClick={() => { setMenu(emptyMenu()); setJsonText(''); }}>New Blank</button>
        </div>
      </form>

      {error ? <div className="status error">{error}</div> : null}
      {success ? <div className="status success">{success}</div> : null}

      <section className="comparison">
        <div className="comparison-card">
          <div className="comparison-header">
            <h2>Original upload</h2>
          </div>
          {preview ? (
            <img src={preview} alt="Uploaded menu preview" />
          ) : (
            <div className="empty">Upload an image to compare it with the rendered result.</div>
          )}
        </div>

        <div className="comparison-card">
          <div className="comparison-header">
            <h2>Final render</h2>
            {renderUrl ? (
              <button className="button small" type="button" onClick={downloadRender}>Download render</button>
            ) : null}
          </div>
          {renderUrl ? (
            <img src={renderUrl} alt="Final menu image" />
          ) : (
            <div className="empty">Generate the final image to compare it here.</div>
          )}
        </div>
      </section>

      <section className="editor">
        <div className="toolbar">
          <h2>Editor</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className="button small" type="button" onClick={handleRender} disabled={!menu || rendering}>
              {rendering ? 'Rendering…' : 'Generate final image'}
            </button>
          </div>
        </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
          <div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
              <button className="button small" onClick={addSection}>Add Section</button>
            </div>

            {menu ? (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <input className="input" value={menu.title || ''} onChange={(e) => updateField(['title'], e.target.value)} placeholder="Menu title" />
                  <input className="input" value={menu.subtitle || ''} onChange={(e) => updateField(['subtitle'], e.target.value)} placeholder="Subtitle" style={{ marginTop: 8 }} />
                </div>

                {(menu.sections || []).map((section, sidx) => (
                  <div key={sidx} className="section">
                    <div className="section-header" onClick={() => toggleSection(sidx)}>
                      <strong>{section.name || 'Untitled Section'}</strong>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="button tiny" onClick={(e) => { e.stopPropagation(); removeSection(sidx); }}>Delete</button>
                        <button className="button tiny" onClick={(e) => { e.stopPropagation(); addItem(sidx); }}>+ Item</button>
                      </div>
                    </div>

                    {openSections[sidx] ? (
                      <div className="section-body">
                        <input className="input" value={section.name} onChange={(e) => updateField(['sections', sidx, 'name'], e.target.value)} placeholder="Section name" />
                        <input className="input" value={section.description || ''} onChange={(e) => updateField(['sections', sidx, 'description'], e.target.value)} placeholder="Section description" />

                        <div className="items">
                          {(section.items || []).map((item, iidx) => {
                            const prices = Array.isArray(item.prices) ? item.prices : [item.price || '', '', ''];
                            const labels = Array.isArray(item.priceLabels) ? item.priceLabels : [];
                            return (
                              <div className="item" key={iidx}>
                                <div style={{ gridColumn: '2 / 3', gridRow: '1 / 2', color: '#374151', fontSize: '0.78rem', fontWeight: 600, paddingBottom: 4 }}>
                                  {labels[0] || 'Price 1'}
                                </div>
                                <div style={{ gridColumn: '3 / 4', gridRow: '1 / 2', color: '#374151', fontSize: '0.78rem', fontWeight: 600, paddingBottom: 4 }}>
                                  {labels[1] || 'Price 2'}
                                </div>
                                <div style={{ gridColumn: '4 / 5', gridRow: '1 / 2', color: '#374151', fontSize: '0.78rem', fontWeight: 600, paddingBottom: 4 }}>
                                  {labels[2] || 'Price 3'}
                                </div>
                                <input
                                  className="input"
                                  style={{ gridColumn: '1 / 2', gridRow: '2 / 3', minWidth: 0 }}
                                  value={item.name}
                                  onChange={(e) => updateField(['sections', sidx, 'items', iidx, 'name'], e.target.value)}
                                  placeholder="Item name"
                                />
                                <input
                                  className="input"
                                  style={{ gridColumn: '2 / 3', gridRow: '2 / 3', minWidth: 0 }}
                                  value={prices[0] || ''}
                                  onChange={(e) => updatePriceOption(sidx, iidx, 0, e.target.value)}
                                  placeholder={labels[0] || 'Price 1'}
                                />
                                <input
                                  className="input"
                                  style={{ gridColumn: '3 / 4', gridRow: '2 / 3', minWidth: 0 }}
                                  value={prices[1] || ''}
                                  onChange={(e) => updatePriceOption(sidx, iidx, 1, e.target.value)}
                                  placeholder={labels[1] || 'Price 2'}
                                />
                                <input
                                  className="input"
                                  style={{ gridColumn: '4 / 5', gridRow: '2 / 3', minWidth: 0 }}
                                  value={prices[2] || ''}
                                  onChange={(e) => updatePriceOption(sidx, iidx, 2, e.target.value)}
                                  placeholder={labels[2] || 'Price 3'}
                                />
                                <div style={{ gridColumn: '5 / 6', gridRow: '2 / 3', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                                  <button className="button tiny" onClick={(e) => { e.stopPropagation(); removeItem(sidx, iidx); }}>Remove</button>
                                </div>
                                <input
                                  className="input description-input"
                                  style={{ gridColumn: '1 / 6', gridRow: '3 / 4', minWidth: 0 }}
                                  value={item.description || ''}
                                  onChange={(e) => updateField(['sections', sidx, 'items', iidx, 'description'], e.target.value)}
                                  placeholder="Description"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: '#6b7280' }}>No menu loaded—extract or paste JSON to begin.</div>
            )}
          </div>
        
        </div>
      </section>

      <style jsx>{`
        .container { max-width: 1100px; margin: 0 auto; padding: 28px 20px; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; }
        .hero { text-align: center; margin-bottom: 18px; }
        h1 { margin: 0; font-size: 2rem; }
        .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 18px; margin-bottom: 18px; }
        .upload-label { display:block; font-weight:600; }
        .preview { margin-top:12px; border-radius:10px; overflow:hidden; border:1px solid #e5e7eb }
        .preview img { display:block; width:100%; height:auto }
        .button { background:#2563eb; color:#fff; padding:10px 14px; border-radius:999px; border:0; font-weight:600; }
        .button.small { padding:8px 10px; font-size:0.9rem }
        .button.tiny { padding:6px 8px; font-size:0.82rem }
        .status { border-radius:12px; padding:10px 12px; margin:12px 0; font-weight:600 }
        .status.error { background:#fee2e2; color:#991b1b }
        .status.success { background:#dcfce7; color:#166534 }
        .comparison { display:grid; grid-template-columns:1fr 1fr; gap:18px; margin:18px 0 }
        .comparison-card { background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:14px; min-height:260px; display:flex; flex-direction:column; }
        .comparison-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px }
        .comparison-card img { width:100%; height:auto; border-radius:12px; border:1px solid #e5e7eb; }
        .empty { flex:1; display:flex; align-items:center; justify-content:center; color:#6b7280; border:1px dashed #d1d5db; border-radius:12px; padding:22px; text-align:center; min-height:220px; }
        .editor { margin: 14px 0 22px }
        .toolbar { display:flex; justify-content:space-between; align-items:center }
        .input { width:100%; padding:8px 10px; border:1px solid #d1d5db; border-radius:8px; margin-bottom:8px; box-sizing:border-box }
        .section { border:1px solid #e6eefc; border-radius:10px; margin-bottom:10px; overflow:hidden }
        .section-header { display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:#f8fafc; cursor:pointer }
        .section-body { padding:10px 12px; background:#fff }
        .item { border-top:1px dashed #eef2ff; padding:14px 0 12px; display:grid; grid-template-columns: minmax(180px, 1.6fr) minmax(120px, 1fr) minmax(120px, 1fr) minmax(120px, 1fr) 80px; grid-template-rows: auto auto auto; gap:10px 10px; align-items:start }
        .item .input { min-width: 0; }
        .item .description-input { margin-top: 0; }
        .price-label { color: #374151; font-size: 0.78rem; font-weight: 600; }
        .render-result { margin-top: 24px; }
        .render-result img { width:100%; max-width:900px; border-radius:14px; border:1px solid #e5e7eb; }
        /* Raw JSON panel removed from owner UI; styles preserved if re-enabled */
        .json { width:100%; min-height:360px; padding:10px; border-radius:10px; border:1px solid #d1d5db; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace }
        .notes { background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px }
      `}</style>
    </main>
  );
}
