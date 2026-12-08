
require("dotenv").config();

const fs = require("fs");
const path = require("path");

async function uploadToIPFS() {

  const filePath = path.join(
    __dirname,
    "../candidate-dossier.enc"
  );

  if (!process.env.PINATA_JWT) {
    throw new Error("PINATA_JWT is missing!");
  }

  if (!fs.existsSync(filePath)) {
    throw new Error("Encrypted file not found!");
  }

  const file = new Blob([
    fs.readFileSync(filePath)
  ]);

  const formData = new FormData();

  formData.append(
    "file",
    file,
    "candidate-dossier.enc"
  );

  const response = await fetch(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    {
      method: "POST",
      headers: {
        Authorization:
          `Bearer ${process.env.PINATA_JWT}`
      },
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(JSON.stringify(result));
  }

  console.log("Upload successful!");
  console.log("IPFS CID:", result.IpfsHash);

  fs.writeFileSync(
    path.join(__dirname, "../portfolio-cid.txt"),
    result.IpfsHash
  );
}

uploadToIPFS().catch(console.error);
