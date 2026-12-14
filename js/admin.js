import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const root = document.querySelector("#admin-app");
const page = document.body.dataset.adminPage;
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("YOUR_PROJECT")
  && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clientPromise = configured
  ? import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm").then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY))
  : Promise.resolve(null);

function message(text, isError = false) {
  const el = document.querySelector("#admin-message");
  if (!el) return;
  el.textContent = text;
  el.className = isError ? "notice error" : "notice";
  el.classList.remove("hidden");
}

function link(label, href) {
  return `<a href="${href}">${escape(label)}</a>`;
}

async function guard() {
  if (!configured) {
    root.innerHTML = `<section class="admin-card"><h1>Admin setup required</h1><p>Set the public Supabase URL and anon key in <code>js/supabase-config.js</code>, then apply the database migration.</p><p>No privileged key belongs in this file.</p><a class="button" href="../index.html">Return to site</a></section>`;
    return null;
  }
  const supabase = await clientPromise;
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session) {
    location.replace("login.html");
    return null;
  }
  const { data: role, error: roleError } = await supabase.from("admin_users").select("role").eq("user_id", session.user.id).maybeSingle();
  if (roleError) throw roleError;
  if (!role || !["admin", "editor"].includes(role.role)) {
    await supabase.auth.signOut();
    root.innerHTML = `<section class="admin-card"><h1>Access denied</h1><p>This account does not have an administrator role.</p><a href="login.html">Return to login</a></section>`;
    return null;
  }
  document.querySelector("#admin-email").textContent = session.user.email || "Signed in";
  document.querySelector("#logout").addEventListener("click", async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) message(signOutError.message, true);
    else location.replace("login.html");
  });
  return { supabase, role: role.role };
}

function adminShell(active) {
  const links = [
    ["Dashboard","dashboard.html"],["Manage News","articles.html"],["Categories","categories.html"],
    ["Advertisements","advertisements.html"],["Sports","sports.html"],["Featured Matches","featured-matches.html"],
    ["Users","users.html"],["Website Settings","settings.html"],["API Settings","api-settings.html"]
  ];
  document.querySelector("#admin-nav").innerHTML = links.map(([label, href]) => `<a class="${active === href ? "active" : ""}" href="${href}">${escape(label)}</a>`).join("");
}

function articleForm(categories = []) {
  return `<form id="article-form" class="form-grid admin-card"><h2>Write an article</h2><input type="hidden" name="id"><label class="form-field">Title<input name="title" required maxlength="180"></label><label class="form-field">URL slug<input name="slug" required pattern="[a-z0-9-]+" maxlength="180"></label><label class="form-field">Category<select name="category_id"><option value="">Uncategorised</option>${categories.map((c)=>`<option value="${escape(c.id)}">${escape(c.name)}</option>`).join("")}</select></label><label class="form-field">Summary<textarea name="summary" required maxlength="500"></textarea></label><label class="form-field">Article body<textarea name="body" required></textarea></label><label class="form-field">Original source URL<input type="url" name="source_url" placeholder="https://publisher.example/article"></label><label><input type="checkbox" name="featured"> Feature article</label><label class="form-field">Status<select name="status"><option value="draft">Draft</option><option value="published">Published</option></select></label><button class="button" type="submit">Save article</button><button class="button secondary hidden" id="cancel-edit" type="button">Cancel edit</button></form>`;
}

async function loadArticles(supabase) {
  const [articles, categories] = await Promise.all([
    supabase.from("articles").select("id,title,slug,summary,status,featured,published_at,created_at,category_id,body,source_url").order("created_at", { ascending: false }),
    supabase.from("categories").select("id,name").order("name")
  ]);
  if (articles.error) throw articles.error;
  if (categories.error) throw categories.error;
  root.innerHTML = `${articleForm(categories.data || [])}<section class="admin-card"><h2>Articles</h2><div class="table-wrap"><table class="standings"><thead><tr><th>Title</th><th>Status</th><th>Featured</th><th>Actions</th></tr></thead><tbody>${(articles.data || []).map((a)=>`<tr><td>${escape(a.title)}</td><td>${escape(a.status)}</td><td>${a.featured?"Yes":"No"}</td><td><button class="button secondary" data-edit="${escape(a.id)}">Edit</button> <button class="button secondary" data-delete="${escape(a.id)}">Delete</button></td></tr>`).join("") || '<tr><td colspan="4">No articles created.</td></tr>'}</tbody></table></div></section>`;
  const form = root.querySelector("#article-form");
  form.querySelector('[name="title"]').addEventListener("input", (e) => {
    if (!form.elements.id.value) form.elements.slug.value = e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const record = { title: values.title.trim(), slug: values.slug.trim(), category_id: values.category_id || null, summary: values.summary.trim(), body: values.body.trim(), source_url: values.source_url || null, featured: form.elements.featured.checked, status: values.status, published_at: values.status === "published" ? new Date().toISOString() : null, updated_at: new Date().toISOString() };
    const result = values.id ? await supabase.from("articles").update(record).eq("id", values.id) : await supabase.from("articles").insert(record);
    if (result.error) return message(result.error.message, true);
    message("Article saved.");
    await loadArticles(supabase);
  });
  root.querySelector("#cancel-edit")?.addEventListener("click", () => loadArticles(supabase));
  root.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => {
    const article = articles.data.find((item) => item.id === button.dataset.edit);
    for (const [key, value] of Object.entries(article)) {
      if (form.elements[key]) form.elements[key].value = value ?? "";
    }
    form.elements.featured.checked = article.featured;
    form.querySelector("#cancel-edit").classList.remove("hidden");
    form.scrollIntoView({ behavior: "smooth" });
  }));
  root.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", async () => {
    if (!confirm("Delete this article permanently?")) return;
    const result = await supabase.from("articles").delete().eq("id", button.dataset.delete);
    if (result.error) return message(result.error.message, true);
    message("Article deleted.");
    await loadArticles(supabase);
  }));
}

async function renderDashboard(supabase) {
  const [articles, ads, users, latest] = await Promise.all([
    supabase.from("articles").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("advertisements").select("id", { count: "exact", head: true }),
    supabase.from("admin_users").select("user_id", { count: "exact", head: true }),
    supabase.from("articles").select("title,created_at,status").order("created_at", { ascending: false }).limit(5)
  ]);
  for (const result of [articles, ads, users, latest]) if (result.error) throw result.error;
  root.innerHTML = `<h1>Dashboard</h1><div class="stats-grid"><div class="stat"><strong>${articles.count || 0}</strong><span>Published articles</span></div><div class="stat"><strong>—</strong><span>Visitors · analytics not connected</span></div><div class="stat"><strong>${ads.count || 0}</strong><span>Advertisements</span></div><div class="stat"><strong>${users.count || 0}</strong><span>Admin/editor accounts</span></div></div><section class="admin-card" style="margin-top:18px"><h2>Latest articles</h2>${(latest.data || []).map((item)=>`<p>${escape(item.title)} <span class="small-muted">· ${escape(item.status)}</span></p>`).join("") || "<p>No articles yet.</p>"}</section><section class="admin-card"><h2>API connection status</h2><p>Sports data refresh status is available under the repository's GitHub Actions tab. Provider credentials are held as GitHub Secrets.</p><a href="api-settings.html">API setup information →</a></section>`;
}

async function renderAds(supabase) {
  const { data, error } = await supabase.from("advertisements").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  root.innerHTML = `<form id="ad-form" class="form-grid admin-card"><h2>Add advertisement</h2><label class="form-field">Name<input required name="name"></label><label class="form-field">Placement<select name="placement"><option>Homepage banner</option><option>Header</option><option>Sidebar</option><option>Between news</option><option>Football section</option><option>Article page</option><option>Footer</option></select></label><label class="form-field">Image URL<input type="url" name="image_url"></label><label class="form-field">Target URL<input type="url" name="target_url"></label><label><input type="checkbox" name="active"> Active</label><button class="button">Save advertisement</button></form><section class="admin-card"><h2>Advertisements</h2>${(data||[]).map((ad)=>`<p><strong>${escape(ad.name)}</strong> · ${escape(ad.placement)} · ${ad.active?"Active":"Inactive"} <button class="button secondary" data-ad-toggle="${escape(ad.id)}" data-active="${ad.active}">${ad.active?"Disable":"Enable"}</button> <button class="button secondary" data-ad-delete="${escape(ad.id)}">Delete</button></p>`).join("") || "<p>No advertisements yet.</p>"}</section>`;
  root.querySelector("#ad-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget, values = Object.fromEntries(new FormData(form));
    const result = await supabase.from("advertisements").insert({ name: values.name.trim(), placement: values.placement, image_url: values.image_url || null, target_url: values.target_url || null, active: form.elements.active.checked });
    if (result.error) return message(result.error.message, true);
    message("Advertisement saved.");
    await renderAds(supabase);
  });
  root.querySelectorAll("[data-ad-toggle]").forEach((button)=>button.addEventListener("click",async()=>{
    const result=await supabase.from("advertisements").update({active:button.dataset.active!=="true"}).eq("id",button.dataset.adToggle);
    if(result.error)return message(result.error.message,true);
    await renderAds(supabase);
  }));
  root.querySelectorAll("[data-ad-delete]").forEach((button)=>button.addEventListener("click",async()=>{
    if(!confirm("Delete this advertisement?"))return;
    const result=await supabase.from("advertisements").delete().eq("id",button.dataset.adDelete);
    if(result.error)return message(result.error.message,true);
    await renderAds(supabase);
  }));
}

async function renderCategories(supabase) {
  const { data, error } = await supabase.from("categories").select("*").order("name");
  if (error) throw error;
  root.innerHTML = `<form id="category-form" class="admin-card form-grid"><h2>Add category</h2><label class="form-field">Name<input name="name" required></label><label class="form-field">Slug<input name="slug" required pattern="[a-z0-9-]+"></label><button class="button">Add category</button></form><section class="admin-card"><h2>Categories</h2>${(data||[]).map((category)=>`<p>${escape(category.name)} <span class="small-muted">(${escape(category.slug)})</span> <button class="button secondary" data-category-delete="${escape(category.id)}">Delete</button></p>`).join("")||"<p>No categories.</p>"}</section>`;
  root.querySelector("#category-form").addEventListener("submit",async(event)=>{
    event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));
    const result=await supabase.from("categories").insert({name:values.name.trim(),slug:values.slug.trim()});
    if(result.error)return message(result.error.message,true);
    await renderCategories(supabase);
  });
  root.querySelectorAll("[data-category-delete]").forEach((button)=>button.addEventListener("click",async()=>{
    if(!confirm("Delete this category? Articles will become uncategorised."))return;
    const result=await supabase.from("categories").delete().eq("id",button.dataset.categoryDelete);
    if(result.error)return message(result.error.message,true);
    await renderCategories(supabase);
  }));
}

async function renderSports(supabase) {
  const {data,error}=await supabase.from("sports").select("*").order("name");
  if(error)throw error;
  root.innerHTML=`<form id="sport-form" class="admin-card form-grid"><h2>Add sport</h2><label class="form-field">Sport name<input name="name" required></label><button class="button">Add sport</button></form><section class="admin-card"><h2>Sports</h2>${(data||[]).map((sport)=>`<p>${escape(sport.name)} · ${sport.enabled?"Enabled":"Disabled"} <button class="button secondary" data-sport-id="${escape(sport.id)}" data-enabled="${sport.enabled}">Toggle</button></p>`).join("")||"<p>No sport records. Configure only available provider data.</p>"}</section>`;
  root.querySelector("#sport-form").addEventListener("submit",async(event)=>{event.preventDefault();const name=new FormData(event.currentTarget).get("name");const result=await supabase.from("sports").insert({name:String(name).trim()});if(result.error)return message(result.error.message,true);await renderSports(supabase);});
  root.querySelectorAll("[data-sport-id]").forEach((button)=>button.addEventListener("click",async()=>{const result=await supabase.from("sports").update({enabled:button.dataset.enabled!=="true"}).eq("id",button.dataset.sportId);if(result.error)return message(result.error.message,true);await renderSports(supabase);}));
}

async function renderFeatured(supabase) {
  const {data,error}=await supabase.from("featured_matches").select("*").order("created_at",{ascending:false});
  if(error)throw error;
  root.innerHTML=`<form id="featured-form" class="admin-card form-grid"><h2>Feature a match</h2><label class="form-field">Provider match ID<input name="provider_match_id" required></label><label class="form-field">Feature until<input name="featured_until" type="datetime-local"></label><button class="button">Save featured match</button><p class="small-muted">Use the match ID from the connected provider. No match data is fabricated here.</p></form><section class="admin-card"><h2>Featured matches</h2>${(data||[]).map((match)=>`<p>Match ${escape(match.provider_match_id)} · ${match.featured_until?escape(new Date(match.featured_until).toLocaleString()):"No expiry"} <button class="button secondary" data-featured-delete="${escape(match.id)}">Remove</button></p>`).join("")||"<p>No featured matches.</p>"}</section>`;
  root.querySelector("#featured-form").addEventListener("submit",async(event)=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));const result=await supabase.from("featured_matches").insert({provider_match_id:values.provider_match_id.trim(),featured_until:values.featured_until?new Date(values.featured_until).toISOString():null});if(result.error)return message(result.error.message,true);await renderFeatured(supabase);});
  root.querySelectorAll("[data-featured-delete]").forEach((button)=>button.addEventListener("click",async()=>{const result=await supabase.from("featured_matches").delete().eq("id",button.dataset.featuredDelete);if(result.error)return message(result.error.message,true);await renderFeatured(supabase);}));
}

async function renderUsers(supabase) {
  const {data,error}=await supabase.from("admin_users").select("user_id,role,created_at").order("created_at");
  if(error)throw error;
  root.innerHTML=`<section class="admin-card"><h1>Administrator accounts</h1><p>Invite users through Supabase Auth. Grant or revoke admin/editor roles in the Supabase SQL editor only.</p>${(data||[]).map((user)=>`<p><code>${escape(user.user_id)}</code> · ${escape(user.role)}</p>`).join("")||"<p>No admin accounts returned.</p>"}</section>`;
}

async function renderSettings(supabase, apiOnly = false) {
  if (apiOnly) {
    root.innerHTML=`<section class="admin-card"><h1>API settings</h1><p>Sports provider credentials must remain server-side. Add the football-data.org token as the GitHub Actions secret <code>FOOTBALL_DATA_API_KEY</code>.</p><p>Configure data sources and refresh schedule in <code>.github/workflows/refresh-sports.yml</code> and <code>scripts/update-sports-data.mjs</code>. Never paste private API keys into this page or the public repository.</p><a href="https://github.com/Nik90-niko/global-sports-daily/actions/workflows/refresh-sports.yml" target="_blank" rel="noopener">View refresh workflow ↗</a></section>`;
    return;
  }
  const {data,error}=await supabase.from("website_settings").select("*").order("key");
  if(error)throw error;
  root.innerHTML=`<form id="settings-form" class="admin-card form-grid"><h1>Website settings</h1><label class="form-field">Setting key<input name="key" required pattern="[a-z0-9_-]+"></label><label class="form-field">JSON value<textarea name="value" required placeholder='{"value":"..."}'></textarea></label><button class="button">Save setting</button></form><section class="admin-card"><h2>Current settings</h2>${(data||[]).map((item)=>`<p><strong>${escape(item.key)}</strong>: <code>${escape(JSON.stringify(item.value))}</code> <button class="button secondary" data-setting-delete="${escape(item.key)}">Delete</button></p>`).join("")||"<p>No settings saved.</p>"}</section>`;
  root.querySelector("#settings-form").addEventListener("submit",async(event)=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));let parsed;try{parsed=JSON.parse(values.value);}catch{return message("Value must be valid JSON.",true);}const result=await supabase.from("website_settings").upsert({key:values.key.trim(),value:parsed,updated_at:new Date().toISOString()});if(result.error)return message(result.error.message,true);await renderSettings(supabase);});
  root.querySelectorAll("[data-setting-delete]").forEach((button)=>button.addEventListener("click",async()=>{const result=await supabase.from("website_settings").delete().eq("key",button.dataset.settingDelete);if(result.error)return message(result.error.message,true);await renderSettings(supabase);}));
}

async function login() {
  if (!configured) return guard();
  const supabase = await clientPromise;
  root.innerHTML=`<form id="login-form" class="admin-card form-grid" style="max-width:440px;margin:60px auto"><h1>Administrator sign in</h1><label class="form-field">Email<input type="email" name="email" autocomplete="username" required></label><label class="form-field">Password<input type="password" name="password" autocomplete="current-password" required></label><button class="button">Sign in</button><div id="admin-message" class="notice hidden"></div><p class="small-muted">Accounts are managed in Supabase Auth. No password is stored by this site.</p></form>`;
  root.querySelector("#login-form").addEventListener("submit",async(event)=>{
    event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));
    const {data,error}=await supabase.auth.signInWithPassword({email:values.email,password:values.password});
    if(error)return message(error.message,true);
    const {data:role,error:roleError}=await supabase.from("admin_users").select("role").eq("user_id",data.user.id).maybeSingle();
    if(roleError){await supabase.auth.signOut();return message(roleError.message,true);}
    if(!role||!["admin","editor"].includes(role.role)){await supabase.auth.signOut();return message("This account is not authorized to administer the site.",true);}
    location.replace("dashboard.html");
  });
}

async function main() {
  if (page === "login") return login();
  adminShell(page);
  const auth = await guard();
  if (!auth) return;
  const { supabase } = auth;
  if (page === "dashboard") await renderDashboard(supabase);
  else if (page === "articles") await loadArticles(supabase);
  else if (page === "advertisements") await renderAds(supabase);
  else if (page === "categories") await renderCategories(supabase);
  else if (page === "sports") await renderSports(supabase);
  else if (page === "featured-matches") await renderFeatured(supabase);
  else if (page === "users") await renderUsers(supabase);
  else if (page === "settings") await renderSettings(supabase);
  else if (page === "api-settings") await renderSettings(supabase, true);
}

main().catch((error) => {
  console.error(error);
  root.innerHTML = `<section class="admin-card"><h1>Admin page could not load</h1><p>${escape(error.message || "Unexpected error")}</p><a href="login.html">Return to sign in</a></section>`;
});
