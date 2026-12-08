
import { useState } from "react";
import {
  BrowserProvider,
  Contract,
  isAddress,
  isHexString
} from "ethers";

import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI
} from "./contractConfig";

import "./App.css";

const CHAIN_ID = 300n;

function App() {
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);

  // Candidate fields
  const [cid, setCid] = useState("");
  const [hash, setHash] = useState("");
  const [recruiter, setRecruiter] = useState("");

  // Recruiter fields
  const [candidate, setCandidate] = useState("");
  const [verifyHash, setVerifyHash] = useState("");

  // Results
  const [portfolio, setPortfolio] = useState(null);
  const [permission, setPermission] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [loading, setLoading] = useState(false);

  // Display messages
  function notify(text, type = "info") {
    setMessage(text);
    setMessageType(type);
  }

  // Extract readable errors
  function getError(error) {
    return (
      error?.reason ||
      error?.shortMessage ||
      error?.info?.error?.message ||
      error?.message ||
      "Une erreur inconnue est survenue."
    );
  }

  // Validate CID and SHA-256 hash
  function validatePortfolioData() {
    if (!cid.trim()) {
      throw new Error("Veuillez saisir le CID IPFS.");
    }

    if (!isHexString(hash.trim(), 32)) {
      throw new Error(
        "Le hash SHA-256 doit contenir 32 octets (64 caractères hexadécimaux après 0x)."
      );
    }
  }

  // Validate Ethereum address
  function validateAddress(address) {
    if (!isAddress(address.trim())) {
      throw new Error("Adresse Ethereum invalide.");
    }
  }

  // Format portfolio information
  function formatPortfolio(result) {
    return {
      cid: result[0],
      hash: result[1],
      createdAt: new Date(
        Number(result[2]) * 1000
      ).toLocaleString("fr-FR"),
      updatedAt: new Date(
        Number(result[3]) * 1000
      ).toLocaleString("fr-FR"),
      version: Number(result[4])
    };
  }

  // Connect MetaMask
  async function connectWallet() {
    try {
      if (!window.ethereum) {
        throw new Error("MetaMask n'est pas installé.");
      }

      if (!isAddress(CONTRACT_ADDRESS)) {
        throw new Error(
          "Veuillez configurer l'adresse du Smart Contract dans contractConfig.js."
        );
      }

      const provider = new BrowserProvider(window.ethereum);

      const network = await provider.getNetwork();

      if (network.chainId !== CHAIN_ID) {
        throw new Error(
          "Veuillez sélectionner zkSync Era Sepolia (Chain ID 300) dans MetaMask."
        );
      }

      const signer = await provider.getSigner();
      const address = await signer.getAddress();

      const smartContract = new Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        signer
      );

      setAccount(address);
      setContract(smartContract);

      notify("Wallet connecté avec succès !", "success");

    } catch (error) {
      notify(getError(error), "error");
    }
  }

  // Disconnect local application session
  function disconnectWallet() {
    setAccount("");
    setContract(null);
    setPortfolio(null);
    setPermission(null);

    notify("Wallet déconnecté de l'application.", "info");
  }

  // 1. Create portfolio (first creation only)
  async function createPortfolio() {
    try {
      if (!contract) {
        throw new Error("Connectez votre wallet.");
      }

      validatePortfolioData();

      setLoading(true);
      notify("Envoi de la transaction de création...", "info");

      const tx = await contract.createPortfolio(
        cid.trim(),
        hash.trim()
      );

      await tx.wait();

      notify(
        "Portfolio créé avec succès ! Version 1.",
        "success"
      );

      await loadCandidatePortfolio();

    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // 2. Update existing portfolio
  async function updatePortfolio() {
    try {
      if (!contract) {
        throw new Error("Connectez votre wallet.");
      }

      validatePortfolioData();

      setLoading(true);
      notify("Mise à jour du portfolio en cours...", "info");

      const tx = await contract.updatePortfolio(
        cid.trim(),
        hash.trim()
      );

      await tx.wait();

      notify(
        "Portfolio mis à jour avec succès !",
        "success"
      );

      await loadCandidatePortfolio();

    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // Read candidate's own portfolio
  async function loadCandidatePortfolio() {
    try {
      if (!contract || !account) return;

      const result = await contract.getPortfolio(account);

      setPortfolio(formatPortfolio(result));

    } catch (error) {
      console.error("Portfolio loading:", getError(error));
    }
  }

  // 3. Authorize recruiter
  async function authorizeRecruiter() {
    try {
      if (!contract) {
        throw new Error("Connectez le wallet candidat.");
      }

      validateAddress(recruiter);

      setLoading(true);

      const tx = await contract.authorizeRecruiter(
        recruiter.trim()
      );

      await tx.wait();

      notify(
        "Recruteur autorisé avec succès !",
        "success"
      );

    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // 4. Revoke recruiter
  async function revokeRecruiter() {
    try {
      if (!contract) {
        throw new Error("Connectez le wallet candidat.");
      }

      validateAddress(recruiter);

      setLoading(true);

      const tx = await contract.revokeRecruiter(
        recruiter.trim()
      );

      await tx.wait();

      notify(
        "Accès du recruteur révoqué avec succès !",
        "success"
      );

    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // 5. Check recruiter permission
  async function checkPermission() {
    try {
      if (!contract || !account) {
        throw new Error("Connectez le wallet recruteur.");
      }

      validateAddress(candidate);

      setLoading(true);

      const result = await contract.isRecruiterAuthorized(
        candidate.trim(),
        account
      );

      setPermission(result);

      notify(
        result
          ? "Le recruteur est autorisé."
          : "Le recruteur n'est pas autorisé.",
        result ? "success" : "error"
      );

    } catch (error) {
      setPermission(null);
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // 6. Get portfolio (authorized users only)
  async function getPortfolio() {
    try {
      if (!contract || !account) {
        throw new Error("Connectez votre wallet.");
      }

      validateAddress(candidate);

      setLoading(true);

      // Check permission before reading the portfolio
      const authorized =
        account.toLowerCase() === candidate.trim().toLowerCase()
        || await contract.isRecruiterAuthorized(
          candidate.trim(),
          account
        );

      if (!authorized) {
        setPortfolio(null);
        setPermission(false);

        throw new Error(
          "Accès refusé : vous n'êtes pas autorisé à consulter ce portfolio."
        );
      }

      const result = await contract.getPortfolio(
        candidate.trim()
      );

      setPortfolio(formatPortfolio(result));
      setPermission(true);

      notify(
        "Portfolio consulté avec succès !",
        "success"
      );

    } catch (error) {
      setPortfolio(null);
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  // 7. Verify portfolio integrity and record verification
  async function verifyIntegrity() {
    try {
      if (!contract || !account) {
        throw new Error("Connectez votre wallet.");
      }

      validateAddress(candidate);

      if (!isHexString(verifyHash.trim(), 32)) {
        throw new Error(
          "Veuillez saisir un hash SHA-256 valide."
        );
      }

      setLoading(true);

      // Verify recruiter permission first
      const authorized =
        account.toLowerCase() === candidate.trim().toLowerCase()
        || await contract.isRecruiterAuthorized(
          candidate.trim(),
          account
        );

      if (!authorized) {
        setPermission(false);

        throw new Error(
          "Accès refusé : vous n'êtes pas autorisé à vérifier ce portfolio."
        );
      }

      // Record verification on the blockchain
      const tx = await contract.verifyPortfolio(
        candidate.trim(),
        verifyHash.trim()
      );

      await tx.wait();

      // Compare submitted hash with stored hash
      const valid = await contract.isPortfolioHashValid(
        candidate.trim(),
        verifyHash.trim()
      );

      if (valid) {
        notify(
          "Intégrité confirmée ! Le hash correspond au fichier enregistré.",
          "success"
        );
      } else {
        notify(
          "Attention : le hash ne correspond pas au portfolio enregistré.",
          "error"
        );
      }

    } catch (error) {
      notify(getError(error), "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <style>{`

        .sp-app {
          min-height: 100vh;
          background: #f4f7fc;
          color: #1e3553;
          font-family: Inter, Arial, sans-serif;
          padding: 35px 5%;
        }

        .sp-container {
          max-width: 1450px;
          margin: auto;
        }

        .sp-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 20px;
          margin-bottom: 35px;
        }

        .sp-brand {
          display: flex;
          align-items: center;
          gap: 15px;
        }

        .sp-logo {
          width: 53px;
          height: 53px;
          display: grid;
          place-items: center;
          border-radius: 15px;
          background: #e5efff;
          color: #2460a0;
          font-size: 26px;
          font-weight: 800;
        }

        .sp-brand h1 {
          margin: 0;
          font-size: 27px;
          letter-spacing: -1px;
        }

        .sp-brand p {
          margin: 5px 0 0;
          color: #8997a9;
          font-size: 13px;
        }

        .sp-wallet {
          display: flex;
          align-items: center;
          gap: 12px;
          background: white;
          border: 1px solid #e6ebf2;
          border-radius: 30px;
          padding: 12px 18px;
          font-size: 13px;
          color: #52657c;
        }

        .sp-dot {
          width: 9px;
          height: 9px;
          background: #20b981;
          border-radius: 50%;
        }

        .sp-features {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          background: white;
          border: 1px solid #e9edf4;
          border-radius: 17px;
          padding: 22px;
          margin-bottom: 50px;
          gap: 15px;
        }

        .sp-feature {
          display: flex;
          align-items: center;
          gap: 12px;
          border-right: 1px solid #edf0f5;
          padding: 8px 15px;
        }

        .sp-feature:last-child {
          border: none;
        }

        .sp-feature-icon {
          background: #edf4ff;
          color: #2863a4;
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          font-size: 19px;
        }

        .sp-feature strong {
          display: block;
          font-size: 13px;
        }

        .sp-feature small {
          display: block;
          color: #9aa5b3;
          font-size: 11px;
          margin-top: 5px;
        }

        .sp-intro {
          margin-bottom: 27px;
        }

        .sp-eyebrow {
          color: #7893b3;
          letter-spacing: 2px;
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
        }

        .sp-intro h2 {
          font-size: 30px;
          margin: 12px 0 8px;
          letter-spacing: -1px;
        }

        .sp-intro p {
          color: #94a0af;
          font-size: 14px;
        }

        .sp-message {
          padding: 17px 20px;
          margin-bottom: 25px;
          border-radius: 10px;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .sp-message.success {
          background: #eaf8f1;
          color: #25815c;
          border: 1px solid #ccebdc;
        }

        .sp-message.error {
          background: #fff1f0;
          color: #b4534b;
          border: 1px solid #f6d9d6;
        }

        .sp-message.info {
          background: #eaf2ff;
          color: #285b93;
          border: 1px solid #d5e5fc;
        }

        .sp-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 25px;
          align-items: stretch;
        }

        .sp-card {
          background: white;
          border: 1px solid #e9edf3;
          border-radius: 19px;
          padding: 35px;
          box-shadow: 0 8px 30px rgba(32, 62, 99, .035);
        }

        .sp-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 17px;
        }

        .sp-card-title {
          display: flex;
          align-items: center;
          gap: 15px;
        }

        .sp-card-icon {
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          background: #eaf2ff;
          color: #2863a4;
          border-radius: 13px;
          font-size: 21px;
        }

        .sp-card-icon.purple {
          background: #f1edff;
          color: #8064cb;
        }

        .sp-card-title small {
          color: #9ba7b5;
          font-size: 9px;
          letter-spacing: 2px;
          font-weight: 800;
        }

        .sp-card-title h3 {
          margin: 7px 0 0;
          font-size: 21px;
        }

        .sp-number {
          color: #c4cfda;
          font-size: 27px;
          font-weight: 800;
        }

        .sp-description {
          color: #9ba5b1;
          font-size: 13px;
          line-height: 1.7;
          margin: 20px 0 27px;
        }

        .sp-field {
          margin-bottom: 20px;
        }

        .sp-field label {
          display: block;
          text-align: center;
          font-size: 12px;
          color: #64758a;
          font-weight: 700;
          margin-bottom: 12px;
        }

        .sp-field input {
          width: 100%;
          box-sizing: border-box;
          padding: 17px;
          border: 1px solid #dfe5ec;
          background: #fcfdff;
          border-radius: 10px;
          font-size: 13px;
          color: #30465e;
          outline: none;
          transition: .2s;
        }

        .sp-field input:focus {
          border-color: #4a83bf;
          box-shadow: 0 0 0 3px #eaf2ff;
        }

        .sp-field input::placeholder {
          color: #b4bdc8;
        }

        .sp-button {
          width: 100%;
          padding: 18px;
          border: none;
          border-radius: 10px;
          cursor: pointer;
          font-weight: 700;
          font-size: 13px;
          transition: .2s;
          margin-bottom: 10px;
        }

        .sp-primary {
          background: #2862a0;
          color: white;
        }

        .sp-primary:hover:not(:disabled) {
          background: #194d85;
          transform: translateY(-1px);
        }

        .sp-secondary {
          background: #edf2fa;
          color: #52677f;
        }

        .sp-secondary:hover:not(:disabled) {
          background: #e1eaf7;
        }

        .sp-success-button {
          background: #eaf8f1;
          color: #25815c;
        }

        .sp-danger-button {
          background: #fff0ef;
          color: #b5534b;
        }

        .sp-button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .sp-button-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .sp-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 33px 0;
          color: #a4afbc;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
          text-align: center;
        }

        .sp-divider:before,
        .sp-divider:after {
          content: "";
          height: 1px;
          background: #edf0f4;
          flex: 1;
        }

        .sp-portfolio {
          margin-top: 27px;
          padding: 24px;
          background: #f7faff;
          border: 1px solid #e1eafa;
          border-radius: 13px;
          overflow-wrap: anywhere;
        }

        .sp-portfolio h4 {
          margin-top: 0;
          font-size: 16px;
        }

        .sp-info-line {
          padding: 11px 0;
          border-bottom: 1px solid #e8eef6;
          font-size: 12px;
        }

        .sp-info-line:last-child {
          border: none;
        }

        .sp-info-line strong {
          color: #61748c;
          display: block;
          margin-bottom: 5px;
        }

        .sp-version {
          display: inline-block;
          color: #247b56;
          background: #e5f7ed;
          border-radius: 20px;
          padding: 5px 11px;
          font-weight: 800;
        }

        .sp-footer {
          text-align: center;
          margin-top: 45px;
          color: #9aa6b4;
          font-size: 11px;
        }

        @media(max-width: 900px) {
          .sp-grid {
            grid-template-columns: 1fr;
          }

          .sp-features {
            grid-template-columns: 1fr 1fr;
          }

          .sp-feature:nth-child(2) {
            border-right: none;
          }
        }

        @media(max-width: 550px) {
          .sp-app {
            padding: 20px 13px;
          }

          .sp-card {
            padding: 22px 17px;
          }

          .sp-features {
            grid-template-columns: 1fr;
          }

          .sp-feature {
            border-right: none;
            border-bottom: 1px solid #edf0f5;
          }

          .sp-button-row {
            grid-template-columns: 1fr;
          }

          .sp-intro h2 {
            font-size: 24px;
          }
        }

      `}</style>

      <div className="sp-app">
        <div className="sp-container">

          {/* HEADER */}

          <header className="sp-header">
            <div className="sp-brand">
              <div className="sp-logo">◇</div>

              <div>
                <h1>SecurePortfolio</h1>
                <p>Decentralized Professional Portfolio</p>
              </div>
            </div>

            <div className="sp-wallet">
              <span className="sp-dot"></span>

              {account
                ? `${account.slice(0, 6)}...${account.slice(-4)}`
                : "Wallet déconnecté"}

              {account && (
                <button
                  onClick={disconnectWallet}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#2862a0",
                    cursor: "pointer",
                    fontWeight: "bold"
                  }}
                >
                  Déconnecter
                </button>
              )}

              {!account && (
                <button
                  onClick={connectWallet}
                  style={{
                    border: "none",
                    background: "#2862a0",
                    color: "white",
                    borderRadius: "7px",
                    padding: "9px 13px",
                    cursor: "pointer"
                  }}
                >
                  Connecter MetaMask
                </button>
              )}
            </div>
          </header>

          {/* FEATURES */}

          <div className="sp-features">

            <div className="sp-feature">
              <div className="sp-feature-icon">◇</div>
              <div>
                <strong>IPFS</strong>
                <small>Stockage décentralisé</small>
              </div>
            </div>

            <div className="sp-feature">
              <div className="sp-feature-icon">⌗</div>
              <div>
                <strong>SHA-256</strong>
                <small>Intégrité des fichiers</small>
              </div>
            </div>

            <div className="sp-feature">
              <div className="sp-feature-icon">⬡</div>
              <div>
                <strong>Smart Contract</strong>
                <small>Permissions maîtrisées</small>
              </div>
            </div>

            <div className="sp-feature">
              <div className="sp-feature-icon">↗</div>
              <div>
                <strong>Versioning</strong>
                <small>Historique du portfolio</small>
              </div>
            </div>

          </div>

          {/* INTRODUCTION */}

          <div className="sp-intro">
            <span className="sp-eyebrow">
              WORKSPACE / CONTROL CENTER
            </span>

            <h2>Tableau de bord</h2>

            <p>
              Gérez votre portfolio et les accès de consultation.
            </p>
          </div>

          {/* MESSAGE */}

          {message && (
            <div className={`sp-message ${messageType}`}>
              {message}
            </div>
          )}

          {/* DASHBOARDS */}

          <div className="sp-grid">

            {/* CANDIDATE */}

            <section className="sp-card">

              <div className="sp-card-header">
                <div className="sp-card-title">
                  <div className="sp-card-icon">◇</div>

                  <div>
                    <small>CANDIDATE SPACE</small>
                    <h3>Espace candidat</h3>
                  </div>
                </div>

                <span className="sp-number">01</span>
              </div>

              <p className="sp-description">
                Enregistrez votre dossier chiffré sur IPFS
                et inscrivez ses références dans la blockchain.
              </p>

              <div className="sp-field">
                <label>IPFS Content Identifier (CID)</label>

                <input
                  value={cid}
                  onChange={e => setCid(e.target.value)}
                  placeholder="bafy... / Qm..."
                />
              </div>

              <div className="sp-field">
                <label>Hash SHA-256 du fichier chiffré</label>

                <input
                  value={hash}
                  onChange={e => setHash(e.target.value)}
                  placeholder="0x + 64 caractères hexadécimaux"
                />
              </div>

              <button
                className="sp-button sp-primary"
                disabled={!contract || loading}
                onClick={createPortfolio}
              >
                Créer mon portfolio
                <span style={{ float: "right" }}>→</span>
              </button>

              <button
                className="sp-button sp-success-button"
                disabled={!contract || loading}
                onClick={updatePortfolio}
              >
                Mettre à jour mon portfolio
                <span style={{ float: "right" }}>↻</span>
              </button>

              <div className="sp-divider">
                GESTION DES AUTORISATIONS
              </div>

              <div className="sp-field">
                <label>Adresse du recruteur</label>

                <input
                  value={recruiter}
                  onChange={e => setRecruiter(e.target.value)}
                  placeholder="0x..."
                />
              </div>

              <div className="sp-button-row">

                <button
                  className="sp-button sp-primary"
                  disabled={!contract || loading}
                  onClick={authorizeRecruiter}
                >
                  Autoriser
                </button>

                <button
                  className="sp-button sp-secondary"
                  disabled={!contract || loading}
                  onClick={revokeRecruiter}
                >
                  Révoquer
                </button>

              </div>

            </section>

            {/* RECRUITER */}

            <section className="sp-card">

              <div className="sp-card-header">
                <div className="sp-card-title">
                  <div className="sp-card-icon purple">⌕</div>

                  <div>
                    <small>RECRUITER SPACE</small>
                    <h3>Espace recruteur</h3>
                  </div>
                </div>

                <span className="sp-number">02</span>
              </div>

              <p className="sp-description">
                Contrôlez les droits d'accès, consultez les
                références et vérifiez l'intégrité du dossier.
              </p>

              <div className="sp-field">
                <label>Adresse du candidat</label>

                <input
                  value={candidate}
                  onChange={e => setCandidate(e.target.value)}
                  placeholder="0x..."
                />
              </div>

              <button
                className="sp-button sp-primary"
                disabled={!contract || loading}
                onClick={checkPermission}
              >
                Vérifier l'autorisation
                <span style={{ float: "right" }}>→</span>
              </button>

              <button
                className="sp-button sp-secondary"
                disabled={!contract || loading}
                onClick={getPortfolio}
              >
                Consulter le portfolio
              </button>

              {permission !== null && (
                <div
                  className={`sp-message ${
                    permission ? "success" : "error"
                  }`}
                >
                  {permission
                    ? "✓ Recruteur autorisé"
                    : "✕ Recruteur non autorisé"}
                </div>
              )}

              <div className="sp-divider">
                CONTRÔLE D'INTÉGRITÉ
              </div>

              <div className="sp-field">
                <label>Hash SHA-256 à vérifier</label>

                <input
                  value={verifyHash}
                  onChange={e => setVerifyHash(e.target.value)}
                  placeholder="Hash du fichier téléchargé"
                />
              </div>

              <button
                className="sp-button sp-success-button"
                disabled={!contract || loading}
                onClick={verifyIntegrity}
              >
                ✓ Vérifier l'intégrité
              </button>

            </section>

          </div>

          {/* PORTFOLIO INFORMATION */}

          {portfolio && (
            <section className="sp-card" style={{ marginTop: 25 }}>

              <div className="sp-card-header">
                <h3>Informations du portfolio</h3>

                <span className="sp-version">
                  VERSION {portfolio.version}
                </span>
              </div>

              <div className="sp-portfolio">

                <div className="sp-info-line">
                  <strong>IPFS CID</strong>
                  {portfolio.cid}
                </div>

                <div className="sp-info-line">
                  <strong>Hash SHA-256</strong>
                  {portfolio.hash}
                </div>

                <div className="sp-info-line">
                  <strong>Date de création</strong>
                  {portfolio.createdAt}
                </div>

                <div className="sp-info-line">
                  <strong>Dernière mise à jour</strong>
                  {portfolio.updatedAt}
                </div>

                <div className="sp-info-line">
                  <strong>Version actuelle</strong>
                  {portfolio.version}
                </div>

              </div>

            </section>
          )}

          <footer className="sp-footer">
            SecurePortfolio · Blockchain · IPFS · SHA-256
          </footer>

        </div>
      </div>
    </>
  );
}

export default App;
