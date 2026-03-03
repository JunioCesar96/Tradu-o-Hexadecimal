// procurarSequences.js
const { spawn } = require("child_process");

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
            resolve({ success: true, message: "Texto localizado pelo Sequences!", data: result });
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
