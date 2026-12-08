
import { useState } from "react";
import { BrowserProvider, Contract } from "ethers";
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  CHAIN_ID
} from "./contractConfig";

import "./App.css";

const short = (s) =>
  s ? `${s.slice(0, 6)}...${s.slice(-4)}` : "";

export default function App() {
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);

  const [candidate, setCandidate] = useState("");
  const [recruiter, setRecruiter] = useState("");
  const [cid, setCid] = useState("");
  const [hash, setHash] = useState("");

  const [portfolio, setPortfolio] = useState(null);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("info");
  const [busy, setBusy] = useState(false);

  const notify = (text, type = "info") => {
    setMessage(text);
    setStatus(type);
  };

  // =====================================
  // CONNECT METAMASK
  // =====================================

  async function connectWallet() {
    try {
      if (!window.ethereum) {
        throw new Error("MetaMask n'est pas installé.");
      }

      // 1. Demander l'autorisation d'accès
      await window.ethereum.request({
        method: "eth_requestAccounts"
      });

      // 2. Vérifier le réseau actif
      const chainId = await window.ethereum.request({
        method: "eth_chainId"
      });

      const detectedChainId = parseInt(chainId, 16);

      console.log(
        "Chain ID détecté :",
        detectedChainId
      );

      console.log(
        "Chain ID attendu :",
        CHAIN_ID
      );

      if (detectedChainId !== Number(CHAIN_ID)) {
        throw new Error(
          `Mauvais réseau ! Chain ID détecté : ${detectedChainId}. Veuillez sélectionner zkSync Sepolia (300).`
        );
      }

      // 3. Initialiser le provider
      const provider = new BrowserProvider(
        window.ethereum
      );

      // 4. Récupérer le signer
      const signer = await provider.getSigner();

      // 5. Récupérer l'adresse
      const address = await signer.getAddress();

      // 6. Initialiser le Smart Contract
      const smartContract = new Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        signer
      );

      setAccount(address);
      setContract(smartContract);

      notify(
        "Wallet connecté avec succès !",
        "success"
      );

    } catch (e) {
      console.error("Erreur MetaMask :", e);

      notify(
        e.shortMessage || e.message,
        "error"
      );
    }
  }

  // =====================================
  // TRANSACTION HELPER
  // =====================================

  async function transact(fn, success) {
    if (!contract) {
      return notify(
        "Connectez d'abord MetaMask.",
        "error"
      );
    }

    setBusy(true);

    try {
      const tx = await fn();

      notify(
        "Transaction envoyée. En attente de confirmation...",
        "info"
      );

      await tx.wait();

      notify(success, "success");

    } catch (e) {
      console.error(e);

      notify(
        e.shortMessage || e.reason || e.message,
        "error"
      );

    } finally {
      setBusy(false);
    }
  }

  // =====================================
  // CREATE PORTFOLIO
  // =====================================

  const createPortfolio = () => {
    if (!cid.trim() || !hash.trim()) {
      return notify(
        "Saisissez le CID et le hash.",
        "error"
      );
    }

    return transact(
      () =>
        contract.createPortfolio(
          cid.trim(),
          hash.trim()
        ),
      "Portfolio enregistré sur la blockchain."
    );
  };

  // =====================================
  // AUTHORIZE RECRUITER
  // =====================================

  const authorize = () => {
    if (!recruiter.trim()) {
      return notify(
        "Saisissez l'adresse du recruteur.",
        "error"
      );
    }

    return transact(
      () =>
        contract.authorizeRecruiter(
          recruiter.trim()
        ),
      "Recruteur autorisé."
    );
  };

  // =====================================
  // REVOKE RECRUITER
  // =====================================

  const revoke = () => {
    if (!recruiter.trim()) {
      return notify(
        "Saisissez l'adresse du recruteur.",
        "error"
      );
    }

    return transact(
      () =>
        contract.revokeRecruiter(
          recruiter.trim()
        ),
      "Accès du recruteur révoqué."
    );
  };

  // =====================================
  // CHECK PERMISSION
  // =====================================

  async function checkPermission() {
    if (!contract) {
      return notify(
        "Connectez d'abord MetaMask.",
        "error"
      );
    }

    if (!candidate.trim() || !recruiter.trim()) {
      return notify(
        "Saisissez les deux adresses.",
        "error"
      );
    }

    try {
      const allowed =
        await contract.isRecruiterAuthorized(
          candidate.trim(),
          recruiter.trim()
        );

      notify(
        allowed
          ? "Le recruteur est autorisé."
          : "Le recruteur n'est pas autorisé.",
        allowed ? "success" : "warning"
      );

    } catch (e) {
      console.error(e);

      notify(
        e.shortMessage || e.message,
        "error"
      );
    }
  }

  // =====================================
  // GET PORTFOLIO
  // =====================================

  async function getPortfolio() {
    if (!contract) {
      return notify(
        "Connectez d'abord MetaMask.",
        "error"
      );
    }

    if (!candidate.trim()) {
      return notify(
        "Saisissez l'adresse du candidat.",
        "error"
      );
    }

    try {
      const r = await contract.getPortfolio(
        candidate.trim()
      );

      setPortfolio({
        cid: r[0],
        hash: r[1],

        created: new Date(
          Number(r[2]) * 1000
        ).toLocaleString(),

        updated: new Date(
          Number(r[3]) * 1000
        ).toLocaleString(),

        version: Number(r[4])
      });

      notify(
        "Portfolio récupéré avec succès.",
        "success"
      );

    } catch (e) {
      console.error(e);

      notify(
        e.shortMessage || e.message,
        "error"
      );
    }
  }

  // =====================================
  // VERIFY INTEGRITY
  // =====================================

  async function verifyIntegrity() {
    if (!contract) {
      return notify(
        "Connectez d'abord MetaMask.",
        "error"
      );
    }

    if (!candidate.trim() || !hash.trim()) {
      return notify(
        "Saisissez l'adresse du candidat et le hash.",
        "error"
      );
    }

    try {
      const valid =
        await contract.isPortfolioHashValid(
          candidate.trim(),
          hash.trim()
        );

      notify(
        valid
          ? "Intégrité vérifiée : le hash correspond."
          : "Attention : le hash ne correspond pas.",
        valid ? "success" : "warning"
      );

    } catch (e) {
      console.error(e);

      notify(
        e.shortMessage || e.message,
        "error"
      );
    }
  }

  // =====================================
  // USER INTERFACE
  // =====================================

  return (
    <div className="app">

      {/* NAVBAR */}

      <nav className="nav">

        <a className="brand" href="#">
          <span className="brand-icon">S</span>
          Secure<span>Portfolio</span>
        </a>

        <div className="nav-actions">

          <span className="network">
            <i />
            zkSync Era Sepolia
          </span>

          <button
            className="wallet"
            onClick={connectWallet}
          >
            {account
              ? `● ${short(account)}`
              : "Connecter MetaMask ↗"}
          </button>

        </div>

      </nav>

      {/* HERO SECTION */}

      <header className="hero">

        <div className="hero-copy">

          <div className="eyebrow">
            <span />
            BLOCKCHAIN-POWERED IDENTITY
          </div>

          <h1>
            Votre parcours.
            <br />
            <em>Votre confiance.</em>
          </h1>

          <p>
            Un espace sécurisé pour stocker,
            partager et vérifier votre portfolio
            professionnel grâce à IPFS et à la blockchain.
          </p>

          <div className="hero-buttons">

            <button
              className="primary"
              onClick={connectWallet}
            >
              Commencer maintenant <b>↗</b>
            </button>

            <a href="#dashboard">
              Découvrir le tableau de bord ↓
            </a>

          </div>

          <div className="trust-line">
            ✓ &nbsp; Stockage décentralisé
            &nbsp; · &nbsp; Accès contrôlé
            &nbsp; · &nbsp; Intégrité vérifiable
          </div>

        </div>

        <div className="hero-art">

          <div className="ring ring-a" />
          <div className="ring ring-b" />

          <div className="identity-card">

            <div className="card-top">
              <span>SECURE IDENTITY</span>
              <span className="online">
                ● VERIFIED
              </span>
            </div>

            <div className="monogram">SP</div>

            <h3>Digital Portfolio</h3>

            <p>Professional identity vault</p>

            <div className="card-rule" />

            <div className="card-row">
              <span>NETWORK</span>
              <b>zkSync Era</b>
            </div>

            <div className="card-row">
              <span>STORAGE</span>
              <b>IPFS Protocol</b>
            </div>

            <div className="seal">✓</div>

          </div>

          <div className="float f1">
            ◈ &nbsp; Decentralized storage
          </div>

          <div className="float f2">
            ⌁ &nbsp; SHA-256 protected
          </div>

        </div>

      </header>

      {/* FEATURES */}

      <div className="feature-strip">

        <div>
          <b className="feature-icon">◈</b>
          <span>
            <strong>IPFS</strong>
            <small>Stockage décentralisé</small>
          </span>
        </div>

        <div>
          <b className="feature-icon">⌑</b>
          <span>
            <strong>SHA-256</strong>
            <small>Intégrité des fichiers</small>
          </span>
        </div>

        <div>
          <b className="feature-icon">⛨</b>
          <span>
            <strong>Smart Contract</strong>
            <small>Permissions maîtrisées</small>
          </span>
        </div>

        <div>
          <b className="feature-icon">↗</b>
          <span>
            <strong>Versioning</strong>
            <small>Historique du portfolio</small>
          </span>
        </div>

      </div>

      {/* DASHBOARD */}

      <main id="dashboard">

        <div className="section-title">

          <div>

            <div className="eyebrow dark">
              WORKSPACE / CONTROL CENTER
            </div>

            <h2>Tableau de bord</h2>

            <p>
              Gérez votre portfolio et les accès de consultation.
            </p>

          </div>

          <span
            className={`connection ${
              account ? "active" : ""
            }`}
          >
            <i />
            {account
              ? "Wallet connecté"
              : "Wallet déconnecté"}
          </span>

        </div>

        {/* NOTIFICATIONS */}

        {message && (
          <div className={`notice ${status}`}>

            <b>
              {status === "success"
                ? "✓"
                : status === "error"
                ? "!"
                : "i"}
            </b>

            {message}

            <button
              onClick={() => setMessage("")}
            >
              ×
            </button>

          </div>
        )}

        <div className="cards">

          {/* CANDIDATE DASHBOARD */}

          <section className="panel">

            <div className="panel-title">

              <span className="panel-symbol blue">
                ◈
              </span>

              <div>
                <small>CANDIDATE SPACE</small>
                <h3>Espace candidat</h3>
              </div>

              <b className="number">01</b>

            </div>

            <p className="description">
              Enregistrez votre dossier chiffré sur IPFS
              et inscrivez ses références dans la blockchain.
            </p>

            <label>
              IPFS Content Identifier (CID)
            </label>

            <input
              value={cid}
              onChange={e => setCid(e.target.value)}
              placeholder="bafy... / Qm..."
            />

            <label>
              Hash SHA-256 du fichier chiffré
            </label>

            <input
              value={hash}
              onChange={e => setHash(e.target.value)}
              placeholder="Coller le hash SHA-256"
            />

            <button
              className="wide primary"
              disabled={!contract || busy}
              onClick={createPortfolio}
            >
              Créer mon portfolio <span>→</span>
            </button>

            <div className="separator">
              GESTION DES AUTORISATIONS
            </div>

            <label>
              Adresse du recruteur
            </label>

            <input
              value={recruiter}
              onChange={e => setRecruiter(e.target.value)}
              placeholder="0x..."
            />

            <div className="button-pair">

              <button
                className="primary"
                disabled={!contract || busy}
                onClick={authorize}
              >
                Autoriser
              </button>

              <button
                className="soft"
                disabled={!contract || busy}
                onClick={revoke}
              >
                Révoquer
              </button>

            </div>

          </section>

          {/* RECRUITER DASHBOARD */}

          <section className="panel">

            <div className="panel-title">

              <span className="panel-symbol purple">
                ⌕
              </span>

              <div>
                <small>RECRUITER SPACE</small>
                <h3>Espace recruteur</h3>
              </div>

              <b className="number">02</b>

            </div>

            <p className="description">
              Contrôlez les droits d'accès, consultez
              les références et vérifiez l'intégrité du dossier.
            </p>

            <label>
              Adresse du candidat
            </label>

            <input
              value={candidate}
              onChange={e => setCandidate(e.target.value)}
              placeholder="0x..."
            />

            <button
              className="wide primary"
              disabled={!contract || busy}
              onClick={checkPermission}
            >
              Vérifier l'autorisation <span>→</span>
            </button>

            <button
              className="wide soft gap-top"
              disabled={!contract || busy}
              onClick={getPortfolio}
            >
              Consulter le portfolio
            </button>

            <div className="separator">
              CONTRÔLE D'INTÉGRITÉ
            </div>

            <label>
              Hash SHA-256 à vérifier
            </label>

            <input
              value={hash}
              onChange={e => setHash(e.target.value)}
              placeholder="Hash du fichier téléchargé"
            />

            <button
              className="wide verify"
              disabled={!contract || busy}
              onClick={verifyIntegrity}
            >
              ✓ &nbsp; Vérifier l'intégrité
            </button>

          </section>

        </div>

        {/* PORTFOLIO INFORMATION */}

        {portfolio && (

          <section className="portfolio">

            <div className="portfolio-head">

              <div>
                <small>BLOCKCHAIN RECORD</small>
                <h3>Informations du portfolio</h3>
              </div>

              <span>
                VERSION {portfolio.version}
              </span>

            </div>

            <div className="data-grid">

              <div className="data-item">
                <small>IPFS CID</small>
                <b>{portfolio.cid}</b>
              </div>

              <div className="data-item">
                <small>HASH SHA-256</small>
                <b>{portfolio.hash}</b>
              </div>

              <div className="data-item">
                <small>DATE DE CRÉATION</small>
                <b>{portfolio.created}</b>
              </div>

              <div className="data-item">
                <small>DERNIÈRE MISE À JOUR</small>
                <b>{portfolio.updated}</b>
              </div>

            </div>

          </section>

        )}

      </main>

      {/* FOOTER */}

      <footer>

        <b>SecurePortfolio</b>

        <span>
          Decentralized. Verifiable. Yours.
        </span>

        <small>
          ● zkSync Era Sepolia
        </small>

      </footer>

    </div>
  );
}
