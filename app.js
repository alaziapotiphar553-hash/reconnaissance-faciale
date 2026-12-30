"use strict";
async function obtenirFluxCamera(facingMode) {
  let derniereErreur = null;
  for (const contrainteSens of [{ exact: facingMode }, { ideal: facingMode }]) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: contrainteSens, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      const piste = stream.getVideoTracks()[0];
      const sensDetecte = piste && piste.getSettings ? piste.getSettings().facingMode : "";
      if (sensDetecte && sensDetecte !== facingMode) {
        stream.getTracks().forEach((track) => track.stop());
        derniereErreur = new Error("Le navigateur a sélectionné une autre caméra.");
        derniereErreur.name = "OverconstrainedError";
        continue;
      }
      return stream;
    } catch (error) {
      derniereErreur = error;
      if (error.name !== "OverconstrainedError" && error.name !== "ConstraintNotSatisfiedError") throw error;
    }
  }
  throw derniereErreur || new Error("Caméra demandée indisponible.");
}
const firebaseConfig = {
  apiKey: "AIzaSyCRbG_EE19gu-dDk_qRzw8-mly1W7k3mck",
  authDomain: "face-278b9.firebaseapp.com",
  projectId: "face-278b9",
  messagingSenderId: "414329656461",
  appId: "1:414329656461:web:6e0946bbc6d27cafb5bec4"
};
const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
const RECONNAISSANCE_MIN = 0.48;
const DOUBLON_DISTANCE_MAX = 0.36;
const MARGE_DOUBLON_MIN = 0.06;
const CONFIANCE_DETECTION_MIN = 0.6;
const INTERVALLE_ANALYSE_MS = 50;
const NOMBRE_ANALYSES_CAPTURE_STABLE = 3;
const ADMIN_EMAIL = "admin@gmail.com";
let derniereErreurCamera = null;
let firebasePret = false;
let db = null, auth = null, personnes = [], modeActuel = "aucun", cameraPrete = false, modelesPrets = false, analyseEnCours = null, descripteursCaptures = [], enregistrementAutomatique = false, pistesIdentifications = [], numeroImageAnalyse = 0, derniereAnalyse = 0, cameraActuelle = "user", cameraStream = null, changementCameraEnCours = false, animationAnalyse = null, generationCamera = 0, generationBoucleAnalyse = 0, boucleAnalyseActive = false, portraitNumerique = null, identificationAnnoncee = "", derniereAlerteIdentite = 0, identitesVerrouillees = new Map(), fichesIdentiteMasquees = false, contexteAudio = null, formulairePersonneValide = false, personneSelectionnee = null, imageCaptureePrete = false, nombreAnalysesCaptureStables = 0, sauvegardeEnCours = false, sauvegardeEnEchec = false, sauvegardeTerminee = false, progressionSauvegarde = 0, messageProgressionSauvegarde = "", progressionSauvegardeTimer = null, adminModeActive = false, adminConnecte = false;
const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const statusElement = document.getElementById("status");
const cameraResult = document.getElementById("cameraResult");
const personName = document.getElementById("personName");
const personLocation = document.getElementById("personLocation");
const personFunction = document.getElementById("personFunction");
const personField = document.getElementById("personField");
const personLevel = document.getElementById("personLevel");
const personInfoForm = document.getElementById("personInfoForm");
const photoRegistration = document.getElementById("photoRegistration");
const openPersonManager = document.getElementById("openPersonManager");
const closePersonManager = document.getElementById("closePersonManager");
const personManager = document.getElementById("personManager");
const personSearch = document.getElementById("personSearch");
const personSearchResults = document.getElementById("personSearchResults");
const editPersonForm = document.getElementById("editPersonForm");
const editPersonName = document.getElementById("editPersonName");
const editPersonLocation = document.getElementById("editPersonLocation");
const editPersonFunction = document.getElementById("editPersonFunction");
const editPersonField = document.getElementById("editPersonField");
const editPersonLevel = document.getElementById("editPersonLevel");
const deletePerson = document.getElementById("deletePerson");
const savePersonButton = document.getElementById("savePerson");
const registerModeButton = document.getElementById("registerMode");
const identifyModeButton = document.getElementById("identifyMode");
const registerControls = document.getElementById("registerControls");
const identifyControls = document.getElementById("identifyControls");
const actionDialog = document.getElementById("actionDialog");
const chooseRegister = document.getElementById("chooseRegister");
const chooseIdentify = document.getElementById("chooseIdentify");
const modeSwitch = document.getElementById("modeSwitch");
const loginDialog = document.getElementById("loginDialog");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminEmail = document.getElementById("adminEmail");
const adminPassword = document.getElementById("adminPassword");
const loginError = document.getElementById("loginError");
const cancelLogin = document.getElementById("cancelLogin");
const backToMain = document.getElementById("backToMain");
const cameraSwitch = document.getElementById("cameraSwitch");
const frontCamera = document.getElementById("frontCamera");
const rearCamera = document.getElementById("rearCamera");
const captureProgressText = document.getElementById("captureProgressText");
const captureProgressBar = document.getElementById("captureProgressBar");
const retakePhotoButton = document.getElementById("retakePhoto");
const identityCard = document.getElementById("identityCard");
const identityProfiles = document.getElementById("identityProfiles");
const closeIdentityCard = document.getElementById("closeIdentityCard");
const adminModeBtn = document.getElementById("adminModeBtn");
const adminModeBanner = document.getElementById("adminModeBanner");
const actionGrid = document.getElementById("actionGrid");
function setAdminMode(active) {
    adminModeActive = !!active;
    if (adminModeActive) { adminConnecte = true; if (chooseRegister) chooseRegister.classList.remove("hidden"); if (actionGrid) actionGrid.classList.remove("single"); if (adminModeBanner) adminModeBanner.style.display = "block"; if (adminModeBtn) adminModeBtn.textContent = "🔓"; sessionStorage.setItem("adminMode", "1"); }
    else { adminConnecte = false; if (chooseRegister) chooseRegister.classList.add("hidden"); if (actionGrid) actionGrid.classList.add("single"); if (adminModeBanner) adminModeBanner.style.display = "none"; if (adminModeBtn) adminModeBtn.textContent = "🔒"; sessionStorage.removeItem("adminMode"); }
}
function estCompteAdministrateur(utilisateur = auth && auth.currentUser) { return Boolean(utilisateur && utilisateur.email && utilisateur.email.toLowerCase() === ADMIN_EMAIL); }
function administrateurAutorise() { return adminModeActive === true || estCompteAdministrateur(); }
function demanderConnexionAdmin() { if (adminModeActive) return; actionDialog.classList.add("closed"); loginDialog.classList.remove("closed"); loginError.textContent = ""; adminEmail.value = ""; adminPassword.value = ""; adminEmail.focus(); }
function afficherStatut(message, type = "") { statusElement.textContent = message; statusElement.className = `status ${type}`; }
function afficherResultat(message, type = "") { cameraResult.textContent = message; cameraResult.className = `camera-result ${type}`; }
function escapeHtml(texte) { const c = document.createElement("div"); c.textContent = texte || ""; return c.innerHTML; }
function afficherResultatsPersonnes(recherche = "") { const terme = recherche.trim().toLowerCase(); const resultats = personnes.filter((p) => { const contenu = [p.nom, p.lieu, p.fonction, p.filiere, p.niveauEtude].join(" ").toLowerCase(); return !terme || contenu.includes(terme); }); personSearchResults.replaceChildren(); if (resultats.length === 0) { const a = document.createElement("p"); a.className = "person-empty"; a.textContent = "Aucune personne trouvée."; personSearchResults.appendChild(a); return; } resultats.forEach((personne) => { const b = document.createElement("button"); b.type = "button"; b.className = "person-result"; b.innerHTML = `<strong>${escapeHtml(personne.nom)}</strong><span>${escapeHtml([personne.lieu, personne.fonction, personne.filiere, personne.niveauEtude].filter(Boolean).join(" - "))}</span>`; b.addEventListener("click", () => selectionnerPersonne(personne)); personSearchResults.appendChild(b); }); }
function ouvrirGestionPersonnes() { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } personManager.classList.remove("hidden"); registerControls.classList.add("hidden"); cameraSwitch.classList.add("hidden"); personSearch.value = ""; editPersonForm.classList.add("hidden"); personneSelectionnee = null; afficherResultatsPersonnes(); }
function fermerGestionPersonnes() { personManager.classList.add("hidden"); if (modeActuel === "enregistrer") { registerControls.classList.remove("hidden"); cameraSwitch.classList.remove("hidden"); } }
function selectionnerPersonne(personne) { personneSelectionnee = personne; editPersonName.value = personne.nom || ""; editPersonLocation.value = personne.lieu || ""; editPersonFunction.value = personne.fonction || ""; editPersonField.value = personne.filiere || ""; editPersonLevel.value = personne.niveauEtude || ""; editPersonForm.classList.remove("hidden"); editPersonName.scrollIntoView({ behavior: "smooth", block: "center" }); }
function reinitialiserInformationsPersonne() { formulairePersonneValide = false; portraitNumerique = null; personInfoForm.reset(); personInfoForm.classList.remove("hidden"); photoRegistration.classList.add("hidden"); }
function mettreAJourProgressionCapture() { if (!captureProgressText || !captureProgressBar) return; const pourcentage = sauvegardeEnCours || sauvegardeTerminee ? progressionSauvegarde : sauvegardeEnEchec ? 0 : imageCaptureePrete ? 100 : Math.round((nombreAnalysesCaptureStables / NOMBRE_ANALYSES_CAPTURE_STABLE) * 100); captureProgressText.textContent = sauvegardeEnCours || sauvegardeEnEchec || sauvegardeTerminee ? messageProgressionSauvegarde : imageCaptureePrete ? "Image prête à valider" : nombreAnalysesCaptureStables > 0 ? `Stabilisation de l’image ${nombreAnalysesCaptureStables}/${NOMBRE_ANALYSES_CAPTURE_STABLE}` : "Recherche d’un visage net"; captureProgressBar.style.width = `${pourcentage}%`; captureProgressBar.parentElement.classList.toggle("saving", sauvegardeEnCours); captureProgressBar.parentElement.classList.toggle("failed", sauvegardeEnEchec); captureProgressBar.parentElement.classList.toggle("completed", sauvegardeTerminee); captureProgressBar.parentElement.setAttribute("aria-valuenow", String(pourcentage)); captureProgressBar.parentElement.setAttribute("aria-valuetext", captureProgressText.textContent); }
function firebaseEstConfigure() { return Boolean(firebaseConfig.apiKey) && !firebaseConfig.apiKey.startsWith("VOTRE_"); }
async function initialiserFirebase() { if (!firebaseEstConfigure()) { afficherStatut("Ajoutez votre firebaseConfig dans app.js", "error"); return false; } if (typeof firebase === "undefined" || typeof firebase.auth !== "function") { afficherStatut("Firebase Auth n’est pas chargé.", "error"); return false; } try { if (!firebase.apps.length) firebase.initializeApp(firebaseConfig); auth = firebase.auth(); auth.onAuthStateChanged(async (user) => { if (estCompteAdministrateur(user)) { setAdminMode(true); await chargerPersonnes(); } else { setAdminMode(false); } }); db = firebase.firestore(); return await chargerPersonnes(); } catch (error) { console.error(error); afficherStatut("Impossible de connecter Firebase : " + error.code, "error"); return false; } }
async function chargerPersonnes() { if (!db) return false; try { const snapshot = await db.collection("personnes").get(); personnes = await Promise.all(snapshot.docs.map(async (document) => { const data = document.data(); let descripteurs = []; if (Array.isArray(data.descripteur) && data.descripteur.length === 128) descripteurs = [new Float32Array(data.descripteur)]; else if (Array.isArray(data.descripteurs) && Array.isArray(data.descripteurs[0])) descripteurs = data.descripteurs.map((d) => new Float32Array(d)); else if (Array.isArray(data.descripteurs)) { for (let i = 0; i + 128 <= data.descripteurs.length; i += 128) descripteurs.push(new Float32Array(data.descripteurs.slice(i, i + 128))); } else if (Array.isArray(data.descripteur)) descripteurs = [new Float32Array(data.descripteur)]; return { id: document.id, nom: data.nomComplet || data.nom, lieu: data.lieu || "", fonction: data.fonction || "", filiere: data.filiere || "", niveauEtude: data.niveauEtude || "", portraitNumerique: Array.isArray(data.portraitNumerique) ? data.portraitNumerique : null, portraitLargeur: Number(data.portraitLargeur) || 160, portraitHauteur: Number(data.portraitHauteur) || 120, descripteurs }; })); afficherStatut(`${personnes.length} personne(s) enregistrée(s)`, "success"); return true; } catch (error) { console.error(error); afficherStatut("Erreur chargement : " + error.code, "error"); return false; } }
async function chargerModeles() { afficherStatut("Chargement des modèles Face API...", "loading"); if (faceapi.tf) { try { await faceapi.tf.setBackend("webgl"); await faceapi.tf.ready(); } catch (e) { await faceapi.tf.setBackend("cpu"); await faceapi.tf.ready(); } } await Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL), faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL), faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)]); }
async function demarrerCamera(facingMode = "user") {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { afficherStatut("Navigateur ne prend pas la caméra", "error"); return false; }
  if (changementCameraEnCours) return false;
  changementCameraEnCours = true;
  const ancienStream = cameraStream;
  const ancienneSource = video.srcObject;
  const cameraPreteAvant = cameraPrete;
  let nouveauStream = null;
  try {
    nouveauStream = await obtenirFluxCamera(facingMode);
    const attenteMetadonnees = new Promise((resolve, reject) => {
      const chargerMetadonnees = () => {
        video.removeEventListener("error", erreurVideo);
        resolve();
      };
      const erreurVideo = () => {
        video.removeEventListener("loadedmetadata", chargerMetadonnees);
        reject(new Error("Vidéo"));
      };
      video.addEventListener("loadedmetadata", chargerMetadonnees, { once: true });
      video.addEventListener("error", erreurVideo, { once: true });
    });
    video.srcObject = nouveauStream;
    await attenteMetadonnees;
    await video.play();
    derniereErreurCamera = null;
    cameraStream = nouveauStream;
    cameraActuelle = facingMode;
    cameraPrete = true;
    generationCamera += 1;
    if (ancienStream && ancienStream !== nouveauStream) ancienStream.getTracks().forEach((track) => track.stop());
    afficherStatut(firebasePret ? "Caméra prête" : "Caméra prête, base indisponible", firebasePret ? "success" : "warning");
    ajusterCanvas();
    lancerAnalyseContinue();
    return true;
  } catch (error) {
    console.error(error);
    derniereErreurCamera = error;
    if (nouveauStream) {
      nouveauStream.getTracks().forEach((track) => track.stop());
      if (video.srcObject === nouveauStream) video.srcObject = ancienneSource;
    }
    cameraStream = ancienStream;
    cameraPrete = cameraPreteAvant;
    if (ancienneSource && cameraPreteAvant) video.play().catch(() => {});
    if (error.name === "NotAllowedError") afficherStatut("Autorisez l’accès à la caméra", "error");
    else if (error.name === "NotFoundError") afficherStatut("Aucune caméra détectée", "error");
    else if (error.name === "OverconstrainedError" && facingMode === "environment") afficherStatut("Caméra arrière indisponible sur cet appareil.", "error");
    else if (error.name === "NotReadableError" || error.name === "AbortError") afficherStatut("Caméra occupée. Fermez les autres onglets ou applications qui l’utilisent, puis réessayez.", "error");
    else if (!window.isSecureContext) afficherStatut("Caméra nécessite HTTPS", "error");
    else afficherStatut(`Impossible d’ouvrir la caméra : ${error.message || error.name}`, "error");
    return false;
  } finally {
    changementCameraEnCours = false;
  }
}
async function changerCamera(facingMode) {
  if (changementCameraEnCours) return;
  if (facingMode === cameraActuelle && cameraPrete) {
    mettreAJourBoutonsCamera();
    return;
  }
  const cameraInitiale = cameraActuelle;
  generationCamera += 1;
  afficherStatut("Changement de caméra...", "loading");
  arreterAnalyseContinue();
  if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  cameraPrete = false;
  video.pause();
  video.srcObject = null;
  video.load();
  await new Promise((resolve) => setTimeout(resolve, 350));
  let ok = await demarrerCamera(facingMode);
  if (!ok && (derniereErreurCamera?.name === "NotReadableError" || derniereErreurCamera?.name === "AbortError")) {
    afficherStatut("Libération de la caméra en cours, nouvelle tentative...", "loading");
    await new Promise((resolve) => setTimeout(resolve, 500));
    ok = await demarrerCamera(facingMode);
  }
  if (ok) {
    mettreAJourBoutonsCamera();
    afficherStatut(firebasePret ? "Caméra prête" : "Caméra prête, base indisponible", firebasePret ? "success" : "warning");
    return;
  }
  const restauree = await demarrerCamera(cameraInitiale);
  mettreAJourBoutonsCamera();
  afficherStatut(restauree ? "Caméra demandée indisponible. Caméra précédente restaurée." : "Impossible de démarrer la caméra. Vérifiez les permissions et la disponibilité de l’appareil.", restauree ? "warning" : "error");
}
async function ouvrirCamera() { const wrap = video.closest(".video-wrap"); wrap.classList.remove("hidden"); cameraSwitch.classList.remove("hidden"); if (cameraPrete) { wrap.classList.add("scanning"); lancerAnalyseContinue(); return true; } const ok = await demarrerCamera(cameraActuelle); wrap.classList.toggle("scanning", ok); return ok; }
function fermerCamera() { const wrap = video.closest(".video-wrap"); wrap.classList.add("hidden"); wrap.classList.remove("scanning"); cameraSwitch.classList.add("hidden"); generationCamera += 1; arreterAnalyseContinue(); if (cameraStream) { cameraStream.getTracks().forEach((t) => t.stop()); cameraStream = null; } video.srcObject = null; cameraPrete = false; }
function mettreAJourBoutonsCamera() { if (!frontCamera || !rearCamera) return; frontCamera.classList.toggle("active", cameraActuelle === "user"); rearCamera.classList.toggle("active", cameraActuelle === "environment"); }
function ajusterCanvas() { if (!video.videoWidth || !video.videoHeight) return; canvas.width = video.videoWidth; canvas.height = video.videoHeight; const wrap = video.closest(".video-wrap"); if (wrap) wrap.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`; const ctx = canvas.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); }
function optionsDetection() { return new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: CONFIANCE_DETECTION_MIN }); }
function relancerCaptureAutomatique() { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } if (!formulairePersonneValide) { afficherStatut("Remplissez les informations", "error"); return; } if (!cameraPrete) { afficherStatut("Caméra pas prête", "error"); return; } if (!firebaseEstConfigure() || !db) { afficherStatut("Configurez Firebase", "error"); return; } const nom = personName.value.trim(); if (nom.length < 2) { afficherStatut("Tapez au moins deux lettres", "error"); return; } descripteursCaptures = []; portraitNumerique = null; imageCaptureePrete = false; nombreAnalysesCaptureStables = 0; sauvegardeEnCours = false; sauvegardeEnEchec = false; sauvegardeTerminee = false; progressionSauvegarde = 0; messageProgressionSauvegarde = ""; enregistrementAutomatique = true; savePersonButton.disabled = true; savePersonButton.textContent = "Recherche d’une image nette..."; retakePhotoButton.classList.add("hidden"); cameraSwitch.classList.remove("hidden"); video.closest(".video-wrap").classList.add("scanning"); video.play().catch(() => {}); derniereAnalyse = 0; afficherStatut(`Recherche d’une image nette pour ${nom}...`, "loading"); afficherResultat("Regardez la caméra, visage bien éclairé", ""); mettreAJourProgressionCapture(); }
function dessinerCadreEnregistrement(detection, contexte) { const box = detection.detection.box; contexte.strokeStyle = "#f6bd60"; contexte.lineWidth = 3; contexte.strokeRect(box.x, box.y, box.width, box.height); }
function capturerPortraitNumerique(detection) { const largeur = 160, hauteur = 120; const miniature = document.createElement("canvas"); miniature.width = largeur; miniature.height = hauteur; const ctx = miniature.getContext("2d", { willReadFrequently: true }); const box = detection.detection.box; const largeurSource = Math.min(video.videoWidth, box.width * 1.5); const hauteurSource = Math.min(video.videoHeight, largeurSource * hauteur / largeur); const x = Math.max(0, Math.min(video.videoWidth - largeurSource, box.x + box.width / 2 - largeurSource / 2)); const y = Math.max(0, Math.min(video.videoHeight - hauteurSource, box.y + box.height / 2 - hauteurSource / 2)); ctx.drawImage(video, x, y, largeurSource, hauteurSource, 0, 0, largeur, hauteur); const pixelsSource = ctx.getImageData(0, 0, largeur, hauteur).data; const pixelsGris = new Array(largeur * hauteur); for (let i = 0; i < pixelsGris.length; i++) { const c = i * 4; pixelsGris[i] = Math.round(pixelsSource[c] * 0.299 + pixelsSource[c + 1] * 0.587 + pixelsSource[c + 2] * 0.114); } return { pixels: pixelsGris, largeur, hauteur }; }
function trouverPersonneDejaEnregistree(descripteur) { const candidats = personnes.map((personne) => { const distances = personne.descripteurs.map((d) => faceapi.euclideanDistance(descripteur, d)).sort((a, b) => a - b).slice(0, 5); if (distances.length === 0) return null; const moyenne = distances.reduce((t, d) => t + d, 0) / distances.length; return { personne, distance: moyenne }; }).filter(Boolean).sort((a, b) => a.distance - b.distance); const meilleur = candidats[0], second = candidats[1]; if (!meilleur || meilleur.distance >= DOUBLON_DISTANCE_MAX) return null; if (second && second.distance - meilleur.distance < MARGE_DOUBLON_MIN) return null; return meilleur.personne; }
function signalerImageDejaEnregistree(personne) { enregistrementAutomatique = false; imageCaptureePrete = false; descripteursCaptures = []; portraitNumerique = null; nombreAnalysesCaptureStables = 0; video.pause(); video.closest(".video-wrap").classList.remove("scanning"); cameraSwitch.classList.add("hidden"); savePersonButton.disabled = true; savePersonButton.textContent = "Image déjà enregistrée"; retakePhotoButton.classList.remove("hidden"); const msg = `Cette image est déjà enregistrée pour ${personne.nom}.`; afficherResultat(msg, "duplicate"); afficherStatut(msg, "warning"); mettreAJourProgressionCapture(); }
async function capturerDescriptorEnregistrement(detection) { if (!enregistrementAutomatique || imageCaptureePrete) return; if (!administrateurAutorise()) { enregistrementAutomatique = false; demanderConnexionAdmin(); return; } const box = detection.detection.box; const largeurMinimale = video.videoWidth * 0.18; if (box.width < largeurMinimale || detection.detection.score < CONFIANCE_DETECTION_MIN) { nombreAnalysesCaptureStables = 0; mettreAJourProgressionCapture(); afficherResultat("Rapprochez-vous et regardez la caméra", "unknown"); return; } nombreAnalysesCaptureStables += 1; mettreAJourProgressionCapture(); if (nombreAnalysesCaptureStables < NOMBRE_ANALYSES_CAPTURE_STABLE) { afficherResultat(`Stabilisation ${nombreAnalysesCaptureStables}/${NOMBRE_ANALYSES_CAPTURE_STABLE}`, ""); return; } const existante = trouverPersonneDejaEnregistree(detection.descriptor); if (existante) { signalerImageDejaEnregistree(existante); return; } if (!portraitNumerique) { try { portraitNumerique = capturerPortraitNumerique(detection); } catch (e) { console.error(e); afficherStatut("Impossible de convertir le portrait", "error"); return; } } descripteursCaptures = [Array.from(detection.descriptor)]; imageCaptureePrete = true; enregistrementAutomatique = false; video.pause(); video.closest(".video-wrap").classList.remove("scanning"); cameraSwitch.classList.add("hidden"); savePersonButton.disabled = false; savePersonButton.textContent = "Valider et enregistrer"; retakePhotoButton.classList.remove("hidden"); afficherResultat("Visage détecté. Vérifiez puis validez.", "known"); afficherStatut("Image prête à valider", "success"); mettreAJourProgressionCapture(); }
async function enregistrerPersonne() { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } if (!imageCaptureePrete || descripteursCaptures.length !== 1) return; const existante = trouverPersonneDejaEnregistree(descripteursCaptures[0]); if (existante) { signalerImageDejaEnregistree(existante); return; } const nom = personName.value.trim(); let etape = "initialisation"; let reussi = false; try { sauvegardeEnCours = true; sauvegardeEnEchec = false; progressionSauvegarde = 12; messageProgressionSauvegarde = "Préparation..."; mettreAJourProgressionCapture(); savePersonButton.disabled = true; if (!administrateurAutorise()) throw new Error("admin/permission-required"); if (!portraitNumerique) throw new Error("portrait-missing"); const ref = db.collection("personnes").doc(); etape = "enregistrement dans Firestore"; progressionSauvegarde = 20; messageProgressionSauvegarde = "Enregistrement en cours : 20 %"; mettreAJourProgressionCapture(); progressionSauvegardeTimer = setInterval(() => { if (progressionSauvegarde >= 90) return; progressionSauvegarde = Math.min(90, progressionSauvegarde + 3); messageProgressionSauvegarde = `Enregistrement en cours : ${progressionSauvegarde} %`; mettreAJourProgressionCapture(); }, 300); await ref.set({ nom: nom, nomComplet: nom, lieu: personLocation.value.trim(), fonction: personFunction.value.trim(), filiere: personField.value.trim(), niveauEtude: personLevel.value.trim(), descripteur: descripteursCaptures[0], descripteurs: descripteursCaptures[0], nombreDescripteurs: 1, portraitNumerique: portraitNumerique.pixels, portraitLargeur: portraitNumerique.largeur, portraitHauteur: portraitNumerique.hauteur, dateEnregistrement: firebase.firestore.FieldValue.serverTimestamp() }); clearInterval(progressionSauvegardeTimer); progressionSauvegardeTimer = null; reussi = true; progressionSauvegarde = 94; messageProgressionSauvegarde = "Vérification : 94 %"; mettreAJourProgressionCapture(); etape = "vérification"; const ok = await chargerPersonnes(); const verifie = ok && personnes.some((p) => p.id === ref.id); progressionSauvegarde = 100; sauvegardeEnCours = false; sauvegardeTerminee = true; messageProgressionSauvegarde = verifie ? "Enregistré et vérifié : 100 %" : "Écriture confirmée : 100 %"; mettreAJourProgressionCapture(); afficherResultat(`Visage enregistré : ${nom}`, "known"); afficherStatut(verifie ? `"${nom}" enregistré et vérifié` : `"${nom}" enregistré`, verifie ? "success" : "warning"); } catch (error) { clearInterval(progressionSauvegardeTimer); progressionSauvegardeTimer = null; console.error("Échec " + etape, error); sauvegardeEnCours = false; sauvegardeEnEchec = !reussi; sauvegardeTerminee = false; progressionSauvegarde = 0; messageProgressionSauvegarde = "Échec : 0 %. Réessayez."; mettreAJourProgressionCapture(); afficherResultat("Échec de l’enregistrement", "unknown"); if (error.message === "admin/permission-required") { afficherStatut("Session admin expirée. Reconnectez-vous.", "error"); } else { afficherStatut(`Échec ${etape} : ${error.code || error.message}`, "error"); } } finally { clearInterval(progressionSauvegardeTimer); progressionSauvegardeTimer = null; sauvegardeEnCours = false; savePersonButton.disabled = reussi; if (reussi) { personName.value = ""; descripteursCaptures = []; portraitNumerique = null; nombreAnalysesCaptureStables = 0; retakePhotoButton.classList.add("hidden"); savePersonButton.textContent = "Enregistrement terminé"; fermerCamera(); } else savePersonButton.textContent = "Réessayer l’enregistrement"; } }
function choisirCorrespondance(descripteur) { const candidats = []; personnes.forEach((personne) => { let min = Infinity; personne.descripteurs.forEach((d) => { const dist = faceapi.euclideanDistance(descripteur, d); min = Math.min(min, dist); }); if (Number.isFinite(min)) candidats.push({ personne, distance: min }); }); candidats.sort((a, b) => a.distance - b.distance); if (candidats.length === 0) return null; const meilleur = candidats[0], second = candidats[1]; if (meilleur.distance >= RECONNAISSANCE_MIN) return null; if (second && second.distance - meilleur.distance < 0.035) return null; return { personne: meilleur.personne, nom: meilleur.personne.nom }; }
function activerAudioDepuisInteraction() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; contexteAudio = contexteAudio || new AC(); if (contexteAudio.state === "suspended") contexteAudio.resume().catch(() => {}); } catch (e) {} }
function jouerSonIdentification() { try { if (!contexteAudio) return; const jouer = () => { const now = contexteAudio.currentTime; [{ debut: 0, freq: 740 }, { debut: 0.14, freq: 988 }].forEach(({ debut, freq }) => { const o = contexteAudio.createOscillator(); const g = contexteAudio.createGain(); o.type = "sine"; o.frequency.setValueAtTime(freq, now + debut); g.gain.setValueAtTime(0.0001, now + debut); g.gain.exponentialRampToValueAtTime(0.12, now + debut + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + debut + 0.12); o.connect(g); g.connect(contexteAudio.destination); o.start(now + debut); o.stop(now + debut + 0.13); }); }; if (contexteAudio.state === "suspended") contexteAudio.resume().then(jouer).catch(() => {}); else jouer(); } catch (e) {} }
function afficherFichesIdentite(correspondances) {
  if (fichesIdentiteMasquees) return;
  correspondances.forEach((correspondance) => identitesVerrouillees.set(correspondance.personne.id, correspondance));
  const uniques = [...identitesVerrouillees.values()];
  if (uniques.length === 0) return;
  const signature = uniques.map(({ personne }) => personne.id).sort().join("|");
  const maintenant = Date.now();
  if (identificationAnnoncee !== signature || maintenant - derniereAlerteIdentite > 5000) {
    identificationAnnoncee = signature;
    derniereAlerteIdentite = maintenant;
    jouerSonIdentification();
  }
  if (identityProfiles.dataset.signature !== signature) {
    identityProfiles.replaceChildren();
    uniques.forEach(({ personne }) => {
      const fiche = document.createElement("article");
      fiche.className = "identity-profile";
      const cadre = document.createElement("div");
      cadre.className = "identity-photo-frame";
      const photo = document.createElement("canvas");
      photo.className = "identity-photo";
      const valide = Array.isArray(personne.portraitNumerique) && personne.portraitNumerique.length === personne.portraitLargeur * personne.portraitHauteur;
      const placeholder = document.createElement("p");
      placeholder.className = "identity-photo-placeholder";
      placeholder.textContent = "Aucun portrait numérique enregistré";
      placeholder.hidden = valide;
      photo.hidden = !valide;
      if (valide) {
        photo.width = personne.portraitLargeur;
        photo.height = personne.portraitHauteur;
        const contexte = photo.getContext("2d");
        const image = contexte.createImageData(photo.width, photo.height);
        personne.portraitNumerique.forEach((valeur, index) => {
          const gris = Math.max(0, Math.min(255, Number(valeur) || 0));
          const pixel = index * 4;
          image.data[pixel] = gris;
          image.data[pixel + 1] = gris;
          image.data[pixel + 2] = gris;
          image.data[pixel + 3] = 255;
        });
        contexte.putImageData(image, 0, 0);
      }
      cadre.append(photo, placeholder);
      const contenu = document.createElement("div");
      contenu.className = "identity-content";
      const eyebrow = document.createElement("p");
      eyebrow.className = "dialog-eyebrow";
      eyebrow.textContent = "Correspondance vérifiée";
      const nom = document.createElement("h2");
      nom.textContent = personne.nom;
      const details = document.createElement("dl");
      details.className = "identity-details";
      [["Lieu", personne.lieu], ["Fonction", personne.fonction], ["Filière", personne.filiere], ["Niveau d’étude", personne.niveauEtude]].forEach(([libelle, valeur]) => {
        const terme = document.createElement("dt");
        terme.textContent = libelle;
        const description = document.createElement("dd");
        description.textContent = valeur || "Non renseigné";
        details.append(terme, description);
      });
      const descriptionProfil = [personne.fonction, personne.lieu && `à ${personne.lieu}`, personne.filiere && `dans la filière ${personne.filiere}`, personne.niveauEtude && `au niveau ${personne.niveauEtude}`].filter(Boolean).join(", ");
      const titre = document.createElement("h3");
      titre.className = "identity-section-title";
      titre.textContent = "Présentation";
      const resume = document.createElement("p");
      resume.className = "identity-message";
      resume.textContent = `Bonjour ${personne.nom}. Profil enregistré : ${descriptionProfil || "informations non renseignées"}.`;
      contenu.append(eyebrow, nom, details, titre, resume);
      fiche.append(cadre, contenu);
      identityProfiles.appendChild(fiche);
    });
    identityProfiles.dataset.signature = signature;
  }
  identityCard.classList.remove("hidden");
}
function masquerFicheIdentite() { fichesIdentiteMasquees = true; identitesVerrouillees.clear(); identityProfiles.replaceChildren(); identityProfiles.dataset.signature = ""; identityCard.classList.add("hidden"); identificationAnnoncee = ""; }
function stabiliserIdentification(correspondance, detection, numeroImage) { const boite = detection.detection.box; const centreX = (boite.x + boite.width / 2) / canvas.width; const centreY = (boite.y + boite.height / 2) / canvas.height; const proche = pistesIdentifications.filter((p) => numeroImage - p.derniereImage <= 2).map((p) => ({ piste: p, dp: Math.hypot(p.centreX - centreX, p.centreY - centreY), da: faceapi.euclideanDistance(detection.descriptor, p.dernierDescripteur) })).filter(({ piste, dp, da }) => piste.derniereImage !== numeroImage && dp < 0.2 && da < 0.58).sort((a, b) => a.da + a.dp * 0.5 - b.da - b.dp * 0.5)[0]; const piste = proche ? proche.piste : { centreX, centreY, dernierDescripteur: Array.from(detection.descriptor), derniereImage: numeroImage, historique: [] }; if (!proche) pistesIdentifications.push(piste); piste.centreX = centreX; piste.centreY = centreY; piste.dernierDescripteur = Array.from(detection.descriptor); piste.derniereImage = numeroImage; piste.historique.push(correspondance ? correspondance.personne.id : null); if (piste.historique.length > 5) piste.historique.shift(); pistesIdentifications = pistesIdentifications.filter((it) => numeroImage - it.derniereImage < 5); const comptes = piste.historique.reduce((r, id) => { if (id) r[id] = (r[id] || 0) + 1; return r; }, {}); const consensus = Object.entries(comptes).sort((a, b) => b[1] - a[1])[0]; if (!consensus || consensus[1] < 3 || !correspondance || consensus[0] !== correspondance.personne.id) return null; return consensus[0]; }
function dessinerIdentification(detection, stable, contexte) { const box = detection.detection.box; const texte = stable ? `Bonjour ${stable.nom}` : "Vérification en cours"; const couleur = stable ? "#36d399" : "#f6bd60"; contexte.strokeStyle = couleur; contexte.lineWidth = 3; contexte.strokeRect(box.x, box.y, box.width, box.height); contexte.fillStyle = couleur; contexte.font = "bold 18px Segoe UI"; const w = contexte.measureText(texte).width; contexte.fillRect(box.x, Math.max(0, box.y - 28), w + 16, 28); contexte.fillStyle = "#11151d"; contexte.fillText(texte, box.x + 8, Math.max(18, box.y - 8)); }
function mettreAJourIdentificationMultiple(detections, contexte) { const numeroImage = ++numeroImageAnalyse; const stables = []; const correspondances = detections.map((d) => choisirCorrespondance(d.descriptor)); const parPersonne = correspondances.reduce((m, c) => { if (c) m.set(c.personne.id, (m.get(c.personne.id) || 0) + 1); return m; }, new Map()); detections.forEach((detection, index) => { const cand = correspondances[index]; const corr = cand && parPersonne.get(cand.personne.id) === 1 ? cand : null; const idStable = stabiliserIdentification(corr, detection, numeroImage); const stable = corr && idStable === corr.personne.id ? corr : null; dessinerIdentification(detection, stable, contexte); if (stable) stables.push(stable); }); afficherFichesIdentite(stables); if (stables.length > 0) afficherResultat(`${stables.length} personne(s) identifiée(s)`, "known"); else afficherResultat(detections.length === 1 ? "Vérification en cours" : "Visages en cours de vérification", ""); }
async function analyserImage() {
  if (!cameraPrete || !modelesPrets) return;
  if (modeActuel === "enregistrer" && !enregistrementAutomatique) return;
  const generationAnalyse = generationCamera;
  if (analyseEnCours === generationAnalyse) return;
  const fluxAnalyse = cameraStream;
  const maintenant = performance.now();
  if (maintenant - derniereAnalyse < INTERVALLE_ANALYSE_MS) return;
  derniereAnalyse = maintenant;
  analyseEnCours = generationAnalyse;
  try {
    ajusterCanvas();
    const detections = await faceapi.detectAllFaces(video, optionsDetection()).withFaceLandmarks().withFaceDescriptors();
    if (generationAnalyse !== generationCamera || fluxAnalyse !== cameraStream || !cameraPrete) return;
    const contexte = canvas.getContext("2d");
    contexte.clearRect(0, 0, canvas.width, canvas.height);
    if (detections.length === 0) {
      if (modeActuel === "identifier") {
        pistesIdentifications = [];
        fichesIdentiteMasquees = false;
        afficherResultat("Aucun visage", "");
      }
      if (modeActuel === "enregistrer" && enregistrementAutomatique) {
        nombreAnalysesCaptureStables = 0;
        mettreAJourProgressionCapture();
        afficherResultat("Aucun visage détecté. Regardez la caméra.", "");
      }
      return;
    }
    if (detections.length > 1 && modeActuel === "enregistrer") {
      nombreAnalysesCaptureStables = 0;
      mettreAJourProgressionCapture();
      afficherResultat("Placez une seule personne", "unknown");
      return;
    }
    if (modeActuel === "enregistrer") {
      await capturerDescriptorEnregistrement(detections[0]);
      dessinerCadreEnregistrement(detections[0], contexte);
      return;
    }
    mettreAJourIdentificationMultiple(detections, contexte);
  } catch (error) {
    if (generationAnalyse !== generationCamera) return;
    console.error(error);
    if (modeActuel === "enregistrer" && enregistrementAutomatique) {
      enregistrementAutomatique = false;
      video.closest(".video-wrap").classList.remove("scanning");
      retakePhotoButton.classList.remove("hidden");
      afficherResultat("Analyse interrompue. Reprenez l’image.", "unknown");
      afficherStatut("Erreur d’analyse. Vérifiez la caméra puis réessayez.", "error");
    }
  } finally {
    if (analyseEnCours === generationAnalyse) analyseEnCours = null;
  }
}
function arreterAnalyseContinue() { generationBoucleAnalyse += 1; boucleAnalyseActive = false; if (animationAnalyse !== null) { cancelAnimationFrame(animationAnalyse); animationAnalyse = null; } }
function lancerAnalyseContinue() { if (boucleAnalyseActive || !cameraPrete || !modelesPrets) return; boucleAnalyseActive = true; const generation = generationBoucleAnalyse; const next = async () => { animationAnalyse = null; if (generation !== generationBoucleAnalyse || !cameraPrete || !modelesPrets) return; await analyserImage(); if (generation !== generationBoucleAnalyse) return; if (cameraPrete && modelesPrets) animationAnalyse = requestAnimationFrame(next); else boucleAnalyseActive = false; }; animationAnalyse = requestAnimationFrame(next); }
function changerMode(mode) { if (mode === "enregistrer" && !administrateurAutorise()) { demanderConnexionAdmin(); return; } modeActuel = mode; pistesIdentifications = []; actionDialog.classList.add("closed"); modeSwitch.classList.remove("hidden"); if (mode === "enregistrer") { fermerCamera(); registerModeButton.classList.add("active"); identifyModeButton.classList.remove("active"); registerControls.classList.remove("hidden"); identifyControls.classList.add("hidden"); afficherResultat("Entrez un nom pour démarrer", ""); descripteursCaptures = []; reinitialiserInformationsPersonne(); mettreAJourProgressionCapture(); const ctx = canvas.getContext("2d"); ctx.clearRect(0, 0, canvas.width, canvas.height); } else { registerModeButton.classList.remove("active"); identifyModeButton.classList.add("active"); registerControls.classList.add("hidden"); identifyControls.classList.remove("hidden"); afficherResultat("Scan en cours", ""); ouvrirCamera(); } }
chooseRegister.addEventListener("click", () => { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } changerMode("enregistrer"); });
chooseIdentify.addEventListener("click", () => { activerAudioDepuisInteraction(); changerMode("identifier"); });
registerModeButton.addEventListener("click", () => { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } changerMode("enregistrer"); });
identifyModeButton.addEventListener("click", () => { activerAudioDepuisInteraction(); changerMode("identifier"); });
frontCamera.addEventListener("click", () => changerCamera("user"));
rearCamera.addEventListener("click", () => changerCamera("environment"));
savePersonButton.addEventListener("click", enregistrerPersonne);
retakePhotoButton.addEventListener("click", relancerCaptureAutomatique);
closeIdentityCard.addEventListener("click", masquerFicheIdentite);
openPersonManager.addEventListener("click", ouvrirGestionPersonnes);
closePersonManager.addEventListener("click", fermerGestionPersonnes);
personSearch.addEventListener("input", () => afficherResultatsPersonnes(personSearch.value));
editPersonForm.addEventListener("submit", async (event) => { event.preventDefault(); if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } if (!personneSelectionnee) return; const nom = editPersonName.value.trim(); if (nom.length < 2) { afficherStatut("Entrez un nom valide", "error"); return; } try { await db.collection("personnes").doc(personneSelectionnee.id).update({ nom, nomComplet: nom, lieu: editPersonLocation.value.trim(), fonction: editPersonFunction.value.trim(), filiere: editPersonField.value.trim(), niveauEtude: editPersonLevel.value.trim() }); await chargerPersonnes(); afficherResultatsPersonnes(personSearch.value); editPersonForm.classList.add("hidden"); personneSelectionnee = null; afficherStatut("Modifié", "success"); } catch (e) { console.error(e); afficherStatut("Impossible de modifier", "error"); } });
deletePerson.addEventListener("click", async () => { if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } if (!personneSelectionnee) return; if (!window.confirm(`Supprimer ${personneSelectionnee.nom} ?`)) return; try { await db.collection("personnes").doc(personneSelectionnee.id).delete(); await chargerPersonnes(); afficherResultatsPersonnes(personSearch.value); editPersonForm.classList.add("hidden"); personneSelectionnee = null; afficherStatut("Supprimé", "success"); } catch (e) { console.error(e); afficherStatut("Impossible de supprimer", "error"); } });
personInfoForm.addEventListener("submit", async (event) => { event.preventDefault(); if (!administrateurAutorise()) { demanderConnexionAdmin(); return; } const champs = [personName, personLocation, personFunction, personField, personLevel]; const manquant = champs.find((c) => c.value.trim().length < 2); if (manquant) { afficherStatut("Remplissez toutes les informations", "error"); manquant.focus(); return; } formulairePersonneValide = true; personInfoForm.classList.add("hidden"); photoRegistration.classList.remove("hidden"); afficherResultat("Caméra ouverte. Regardez droit devant vous.", "known"); const ok = await ouvrirCamera(); if (ok) relancerCaptureAutomatique(); });
adminLoginForm.addEventListener("submit", async (event) => { event.preventDefault(); loginError.textContent = ""; const email = adminEmail.value.trim().toLowerCase(); const password = adminPassword.value; if (email !== ADMIN_EMAIL) { loginError.textContent = "Utilisez l’adresse admin."; return; } if (!password) { loginError.textContent = "Entrez mot de passe."; return; } if (!auth) { loginError.textContent = "Firebase Auth indisponible."; return; } try { await auth.signInWithEmailAndPassword(email, password); adminConnecte = estCompteAdministrateur(auth.currentUser); setAdminMode(true); loginDialog.classList.add("closed"); changerMode("enregistrer"); } catch (error) { console.error(error); loginError.textContent = (error.code || "Erreur") + " : " + error.message; adminPassword.select(); } });
cancelLogin.addEventListener("click", () => { loginDialog.classList.add("closed"); actionDialog.classList.remove("closed"); });
backToMain.addEventListener("click", async () => { descripteursCaptures = []; enregistrementAutomatique = false; imageCaptureePrete = false; nombreAnalysesCaptureStables = 0; modeActuel = "aucun"; fermerCamera(); reinitialiserInformationsPersonne(); mettreAJourProgressionCapture(); registerControls.classList.add("hidden"); identifyControls.classList.add("hidden"); modeSwitch.classList.add("hidden"); cameraSwitch.classList.add("hidden"); actionDialog.classList.remove("closed"); afficherResultat("En attente", ""); const ctx = canvas.getContext("2d"); ctx.clearRect(0, 0, canvas.width, canvas.height); });
if (adminModeBtn) adminModeBtn.addEventListener("click", async (e) => { e.preventDefault(); if (adminModeActive) { try { if (auth) await auth.signOut(); } catch (e) {} setAdminMode(false); afficherStatut("Mode Admin désactivé", ""); } else { demanderConnexionAdmin(); } });
mettreAJourBoutonsCamera();
window.addEventListener("DOMContentLoaded", async () => { firebasePret = await initialiserFirebase(); try { await chargerModeles(); modelesPrets = true; afficherStatut(firebasePret ? "Modèles et base prêts" : "Modèles prêts, base indisponible", firebasePret ? "success" : "warning"); if (cameraPrete) lancerAnalyseContinue(); } catch (error) { console.error(error); afficherStatut("Impossible de charger les modèles Face API.", "error"); return; } });