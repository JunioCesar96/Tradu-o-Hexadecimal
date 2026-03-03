// procurarSequences.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

function procurarSequences(texto) {
  return new Promise((resolve, reject) => {
    if (!texto) {
      return reject({ status: 400, message: "Texto para procurar não fornecido." });
    }

    const py = spawn("py", ["procurar_imhex.py"], { stdio: ["pipe", "pipe", "pipe"] });

    let output = "";
    let errorOutput = "";

    py.stdout.on("data", (data) => {
      output += data.toString("utf8");
    });

    py.stderr.on("data", (data) => {
      errorOutput += data.toString("utf8");
    });

    py.on("close", (code) => {
      if (code === 0) {
        try {
          const result = JSON.parse(output);
          if (result) {
            // 🔹 Carrega o config.json
            const configPath = path.join(__dirname, "public", "config.json");
            const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

            const profileName = config.profile;
            const profile = config[profileName];

            if (!profile || !profile.string_output_json) {
              return reject({ status: 500, message: "Configuração inválida no config.json" });
            }

            const filePath = path.join(__dirname, profile.string_output_json);

            // Lê o JSON original (array)
            let originalData = [];
            try {
              const rawData = fs.readFileSync(filePath, "utf8");
              originalData = JSON.parse(rawData);
            } catch (err) {
              originalData = [];
            }

            // Verifica se offset já existe no originalData
            const offsetExists = (offset) => {
              return originalData.some(item => item.offset === offset);
            };

            const toAdd = Array.isArray(result) ? result : [result];

            let addedCount = 0;

            for (const item of toAdd) {
              if (!offsetExists(item.offset)) {
                originalData.push(item);
                addedCount++;
              }
            }

            // Salva o JSON atualizado
            fs.writeFileSync(filePath, JSON.stringify(originalData, null, 2), "utf8");

            resolve({
              success: true,
              message: `Texto localizado pelo Sequences! ${addedCount} item(ns) adicionado(s).`,
              data: toAdd
            });
          } else {
            reject({ status: 404, message: "Texto não encontrado no blob (ImHex)." });
          }
        } catch (e) {
          reject({ status: 500, message: "Erro ao interpretar resposta do Python.", error: e.message });
        }
      } else {
        reject({ status: 500, message: "Erro ao executar script Python.", error: errorOutput });
      }
    });

    py.stdin.write(texto);
    py.stdin.end();
  });
}




module.exports = procurarSequences;
