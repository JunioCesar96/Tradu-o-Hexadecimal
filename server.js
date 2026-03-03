const express = require("express");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const procurarSequences = require("./js/procurarSequences.js");
const e = require("express");


const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));
app.use(express.static("public"));

// Função para procurar texto dentro do blob
function procurarNoBlob(texto) {
  const blobPath = path.join(__dirname, "public", "en-US.blob");
  if (!fs.existsSync(blobPath)) {
    throw new Error("Arquivo en-US.blob não encontrado!");
  }

  const rawData = fs.readFileSync(blobPath);

  // Tentar decodificar como UTF-8
  const asString = rawData.toString("utf8");

  // Usar expressão regular para localizar (ignora diferenças de espaços extras)
  const regex = new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const match = regex.exec(asString);

  if (!match) {
    return null;
  }

  return {
    offset: match.index,
    length: texto.length,
    text: texto
  };
}


// Salvar tradução 
app.post("/salvar", (req, res) => {
  try {
    // 🔹 Carrega o config.json
    const configPath = path.join(__dirname, "public", "config.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

    const profileName = config.profile;
    const profile = config[profileName];

    if (!profile || !profile.translated_strings_json || !profile.string_output_json) {
      return res.status(500).json({ success: false, message: "Configuração inválida no config.json" });
    }

    const translatedFilePath = path.join(__dirname, profile.translated_strings_json);
    const originalFilePath = path.join(__dirname, profile.string_output_json);

    // 🔸 Carrega traduções atuais
    let currentData = [];
    if (fs.existsSync(translatedFilePath)) {
      currentData = JSON.parse(fs.readFileSync(translatedFilePath, "utf8"));
    }

    // 🔸 Carrega os dados originais
    let originalData = [];
    if (fs.existsSync(originalFilePath)) {
      originalData = JSON.parse(fs.readFileSync(originalFilePath, "utf8"));
    }

    req.body.forEach(change => {
      let entry = currentData.find(e => e.offset === change.offset);

      if (entry) {
        // Atualiza texto existente
        entry.text = change.text;

        const originalEntry = originalData.find(e => e.offset === change.offset);
        const length = originalEntry?.length ?? change.text.length;
        entry.length = length;
      } else {
        // Procura o length no original
        const originalEntry = originalData.find(e => e.offset === change.offset);
        const length = originalEntry?.length ?? change.text.length;

        // Adiciona nova entrada com fallback para text.length
        currentData.push({
          offset: change.offset,
          text: change.text,
          length: length
        });
      }
    });

    fs.writeFile(translatedFilePath, JSON.stringify(currentData, null, 2), "utf8", (err) => {
      if (err) {
        console.error("Erro ao salvar:", err);
        return res.status(500).json({ success: false, message: "Erro ao salvar arquivo" });
      }
      res.json({ success: true, message: "Alterações salvas com sucesso!" });
    });

  } catch (err) {
    console.error("Erro ao salvar:", err);
    res.status(500).json({ success: false, message: "Erro interno ao salvar traduções." });
  }
});


// Novo endpoint: sincronizar arquivos JSON (original e traduzido) adionando novos offsets que nao existam do original no traduzido
app.post("/sincronizar", (req, res) => {
  const originalPath = path.join(__dirname, "public", "game_strings.json");
  const translatedPath = path.join(__dirname, "public", "game_strings_pt-br.json");

  if (!fs.existsSync(originalPath)) {
    return res.status(500).send("Arquivo game_strings.json não encontrado.");
  }
  if (!fs.existsSync(translatedPath)) {
    return res.status(500).send("Arquivo game_strings_pt-br.json não encontrado.");
  }

  const originalData = JSON.parse(fs.readFileSync(originalPath, "utf8"));
  let translatedData = JSON.parse(fs.readFileSync(translatedPath, "utf8"));

  let novos = 0;
  originalData.forEach(orig => {
    const existe = translatedData.find(t => t.offset === orig.offset);
    if (!existe) {
      translatedData.push({
        offset: orig.offset,
        length: orig.length,
        text: "" // vazio para traduzir depois
      });
      novos++;
    }
  });

  fs.writeFileSync(translatedPath, JSON.stringify(translatedData, null, 2), "utf8");

  res.json({
    success: true,
    message: `Sincronização concluída! ${novos} novos offsets adicionados.`
  });
});


// 🔹 Roda o script Python para extrair o blob
app.post("/extrair", (req, res) => {
  const py = spawn("py", ["blob_to_json.py"]);

  let output = "";
  py.stdout.on("data", (data) => {
    output += data.toString();
  });

  let errorOutput = "";
  py.stderr.on("data", (data) => {
    errorOutput += data.toString();
  });

  py.on("close", (code) => {
    if (code === 0) {
      res.json({ success: true, message: "Extração concluída com sucesso!", log: output });
    } else {
      res.status(500).json({ success: false, message: "Erro ao rodar script Python.", error: errorOutput });
    }
  });
});


// 🔹 Fluxo completo: gerar_diferencas.py -> json_to_blob.py -> compress_blob.py
app.post("/gerar-blob", (req, res) => {
  const pyDiff = spawn("py", ["gerar_diferencas.py"]); // primeiro
  let diffOutput = "";
  let diffError = "";

  pyDiff.stdout.on("data", (data) => { diffOutput += data.toString(); });
  pyDiff.stderr.on("data", (data) => { diffError += data.toString(); });

  pyDiff.on("close", (diffCode) => {
    if (diffCode === 0) {
      // 🔹 depois roda json_to_blob.py
      const pyBlob = spawn("py", ["json_to_blob.py"]);
      let blobOutput = "";
      let blobError = "";

      pyBlob.stdout.on("data", (data) => { blobOutput += data.toString(); });
      pyBlob.stderr.on("data", (data) => { blobError += data.toString(); });

      pyBlob.on("close", (blobCode) => {
        if (blobCode === 0) {
          // 🔹 por fim roda compress_blob.py
          const pyCompress = spawn("py", ["compress_blob.py"]);
          let compOutput = "";
          let compError = "";

          pyCompress.stdout.on("data", (data) => { compOutput += data.toString(); });
          pyCompress.stderr.on("data", (data) => { compError += data.toString(); });

          pyCompress.on("close", (compCode) => {
            if (compCode === 0) {
              res.json({
                success: true,
                message: "✅ Blob gerado e compactado com sucesso!",
                log: diffOutput + "\n\n" + blobOutput + "\n\n" + compOutput
              });
            } else {
              res.status(500).json({
                success: false,
                message: "❌ Erro ao rodar compress_blob.py",
                error: compError
              });
            }
          });

        } else {
          res.status(500).json({
            success: false,
            message: "❌ Erro ao rodar json_to_blob.py",
            error: blobError
          });
        }
      });

    } else {
      res.status(500).json({
        success: false,
        message: "❌ Erro ao rodar gerar_diferencas.py",
        error: diffError
      });
    }
  });
});


app.post("/procurar", async (req, res) => {
  const { texto } = req.body;

  console.log("Procurando texto no blob:", texto);

  if (!texto) {
    return res.status(400).json({ success: false, message: "Texto para procurar não fornecido." });
  }

  const py = spawn("py", ["procurar.py"], { stdio: ["pipe", "pipe", "pipe"] });

  let output = "";
  let errorOutput = "";

  py.stdout.on("data", (data) => {
    output += data.toString("utf8");
  });

  py.stderr.on("data", (data) => {
    errorOutput += data.toString("utf8");
  });

  py.on("close", async (code) => {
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
            return res.status(500).json({ success: false, message: "Configuração inválida no config.json" });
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

          // Garante que result é array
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

          // Retorna resposta de sucesso
          res.json({
            success: true,
            message: `Texto localizado! ${addedCount} item(ns) adicionado(s).`,
            data: toAdd
          });
        } else {
          const result = await procurarSequences(texto);
          res.json(result);
          //res.status(404).json({ success: false, message: "Texto não encontrado no blob." });
        }
      } catch (e) {
        res.status(500).json({ success: false, message: "Erro ao interpretar resultado do Python.", error: e.message });
      }
    } else {
      res.status(500).json({ success: false, message: "Erro ao executar script Python.", error: errorOutput });
    }
  });

  py.stdin.write(texto);
  py.stdin.end();
});


// Novo endpoint: traduzir texto via script Python
app.post("/traduzir", (req, res) => {
  const { offset, original } = req.body;

  if (!original) {
    return res.status(400).json({ success: false, message: "Texto original não fornecido." });
  }

  const py = spawn("py", ["translate.py"], { stdio: ["pipe", "pipe", "pipe"] });

  let output = "";
  let errorOutput = "";

  py.stdout.on("data", (data) => {
    output += data.toString("utf8"); // 🔹 força UTF-8
  });

  py.stderr.on("data", (data) => {
    errorOutput += data.toString("utf8"); // 🔹 idem
  });

  py.on("close", (code) => {
    if (code === 0) {
      res.json({ success: true, translation: output.trim() });
    } else {
      res.status(500).json({ success: false, message: "Erro ao traduzir.", error: errorOutput });
    }
  });

  py.stdin.write(original);
  py.stdin.end();
});



//pode deletar
app.post("/procurar_ImHex", (req, res) => {
  const { texto } = req.body;

  console.log("🔍 Procurando via ImHex:", texto);

  if (!texto) {
    return res.status(400).json({ success: false, message: "Texto para procurar não fornecido." });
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
          res.json({ success: true, message: "Texto localizado pelo Sequences!", data: result });
        } else {
          res.status(404).json({ success: false, message: "Texto não encontrado no blob (ImHex)." });
        }
      } catch (e) {
        res.status(500).json({ success: false, message: "Erro ao interpretar resposta do Python.", error: e.message });
      }
    } else {
      res.status(500).json({ success: false, message: "Erro ao executar script Python.", error: errorOutput });
    }
  });

  py.stdin.write(texto);
  py.stdin.end();
});

app.post("/procurar_Sequences", async (req, res) => {
  const { texto } = req.body;

  console.log("🔍 Procurando via ImHex (Sequences):", texto);

  if (!texto) {
    return res.status(400).json({ success: false, message: "Texto para procurar não fornecido." });
  }

  try {
    const result = await procurarSequences(texto);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ success: false, ...err });
  }
});



app.post("/substituir", (req, res) => {
  const { offset, length, novoTexto } = req.body;

  console.log("Substituindo texto no blob:", { offset, length, novoTexto });

  if (typeof offset !== "number" || typeof length !== "number" || typeof novoTexto !== "string") {
    return res.status(400).json({ success: false, message: "Dados inválidos para substituição." });
  }

  const py = spawn("py", ["substituir_texto_blob.py"], { stdio: ["pipe", "pipe", "pipe"] });

  let output = "", errorOutput = "";

  py.stdout.on("data", (data) => output += data.toString("utf8"));
  py.stderr.on("data", (data) => errorOutput += data.toString("utf8"));

  py.on("close", (code) => {
    if (code === 0) {
      res.json({ success: true, message: "Texto substituído com sucesso." });
    } else {
      res.status(500).json({ success: false, message: "Erro ao substituir texto.", error: errorOutput });
    }
  });

  const payload = JSON.stringify({ offset, length, novoTexto });
  py.stdin.write(payload);
  py.stdin.end();
});


app.post("/abrir-jogo", (req, res) => {
  console.log("Abrindo jogo...");

  // Agora chamamos open_exe.py
  const py = spawn("py", ["open_exe.py"], { stdio: ["pipe", "pipe", "pipe"] });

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
        const result = JSON.parse(output || "{}");
        if (result && result.success) {
          res.json({ success: true, message: "Jogo aberto com sucesso!", data: result });
        } else {
          res.status(500).json({ success: false, message: "Python executou, mas sinalizou falha.", data: result });
        }
      } catch (e) {
        res.status(500).json({
          success: false,
          message: "Erro ao interpretar JSON retornado pelo Python.",
          error: e.message,
          rawOutput: output
        });
      }
    } else {
      res.status(500).json({
        success: false,
        message: "Erro ao executar script Python.",
        error: errorOutput || `Código de saída: ${code}`
      });
    }
  });

  // Nenhum input necessário
  py.stdin.end();
});





app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
