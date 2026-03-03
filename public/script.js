let editor; // variável global para manter a instância

class TranslationEditor {
    constructor(originalData, translatedData) {
        this.originalData = originalData;
        this.translatedData = translatedData;
        this.changes = {};
        this.tableBody = document.querySelector("#translation-table tbody");

        this.populateFilters();
        this.renderTable();

        document.getElementById("filter-status").addEventListener("change", () => this.renderTable());
        document.getElementById("filter-offset").addEventListener("change", () => this.renderTable());
        document.getElementById("search-offset").addEventListener("input", () => this.renderTable());
        document.getElementById("filter-text").addEventListener("change", () => this.renderTable());
        document.getElementById("search-text").addEventListener("input", () => this.renderTable());

        document.getElementById("save-btn").addEventListener("click", () => this.saveChanges());
        document.getElementById("sync-btn").addEventListener("click", async () => {
            const resposta = await fetch("/sincronizar", { method: "POST" });
            const data = await resposta.json();

            if (data.success) {
                alert("✅ " + data.message);
                const updatedTranslated = await fetch("game_strings_pt-br.json").then(r => r.json());
                this.translatedData = updatedTranslated;
                this.renderTable();
            } else {
                alert("❌ Erro: " + data.message);
            }
        });

        // 🔹 Botão de extração (Python)
        document.getElementById("extract-btn").addEventListener("click", async () => {
            const resposta = await fetch("/extrair", { method: "POST" });
            const data = await resposta.json();

            if (data.success) {
                alert("✅ " + data.message + "\n\n" + data.log);
                // Recarregar o JSON extraído
                const updatedOriginal = await fetch("game_strings.json").then(r => r.json());
                if (editor) {
                    editor.originalData = updatedOriginal;
                    editor.renderTable();
                }
                this.webConsoleLog("✅ " + data.message + "\n\n" + data.log);
            } else {
                alert("❌ Erro: " + data.message + "\n\n" + data.error);
                this.webConsoleLog("❌ Erro: " + data.message + "\n\n" + data.error);
            }
        });

        // 🔹 Botão de gerar blob (Python)
        document.getElementById("generate-blob-btn").addEventListener("click", async () => {
            const resposta = await fetch("/gerar-blob", { method: "POST" });
            const data = await resposta.json();

            if (data.success) {
                alert("✅ " + data.message + "\n\n" + data.log);
                this.webConsoleLog("✅ " + data.message + "\n\n" + data.log);
            } else {
                alert("❌ Erro: " + data.message + "\n\n" + data.error);
                this.webConsoleLog("❌ Erro: " + data.message + "\n\n" + data.error);
            }
        });


        document.getElementById("translate-all-btn").addEventListener("click", () => {
            editor.translateAll();
        });


        document.getElementById("btn-procurar-texto-blob").addEventListener("click", async () => {
            this.searchTextInBlob(document.getElementById("search-text").value)
        });

        document.getElementById("btn-procurar-imhex").addEventListener("click", async () => {
            const searchText = document.getElementById("search-text").value;
            await this.searchTextInBlobSequences(searchText);
        });

        document.getElementById("btn-abrir-jogo").addEventListener("click", async () => {
            await this.openGame();
        });






    }

    getStatus(originalText, translatedText, maxLen) {
        if (!translatedText || translatedText.trim() === "") return "traducao-invalida";
        if (originalText === translatedText) return "sem-mudancas";
        if (translatedText.length <= maxLen) return "traducao-valida";
        return "traducao-invalida";
    }

    populateFilters() {
        const offsetSelect = document.getElementById("filter-offset");
        const textSelect = document.getElementById("filter-text");

        this.originalData.forEach(entry => {
            let opt = document.createElement("option");
            opt.value = entry.offset;
            opt.textContent = entry.offset;
            offsetSelect.appendChild(opt);

            let optText = document.createElement("option");
            optText.value = entry.text;
            optText.textContent = entry.text;
            textSelect.appendChild(optText);
        });
    }

    renderTable() {
        this.tableBody.innerHTML = "";

        const statusFilter = document.getElementById("filter-status").value;
        const offsetFilter = document.getElementById("filter-offset").value;
        const searchOffset = document.getElementById("search-offset").value;
        const textFilter = document.getElementById("filter-text").value;
        const searchText = document.getElementById("search-text").value.toLowerCase();

        let encontrou = false;

        this.originalData.forEach(orig => {
            const trans = this.translatedData.find(t => t.offset === orig.offset);
            const translatedText = trans ? trans.text : "";
            const status = this.getStatus(orig.text, translatedText, orig.length);

            if (statusFilter !== "todos" && status !== statusFilter) return;
            if (offsetFilter !== "todos" && parseInt(offsetFilter) !== orig.offset) return;
            if (searchOffset && parseInt(searchOffset) !== orig.offset) return;
            if (textFilter !== "todos" && textFilter !== orig.text) return;
            if (searchText && !orig.text.toLowerCase().includes(searchText) && !translatedText.toLowerCase().includes(searchText)) return;

            encontrou = true;

            const tr = document.createElement("tr");
            tr.classList.add(status);

            tr.innerHTML = `
                <td data-status="${status.replace("-", " ")}">${status.replace("-", " ")}</td>
                <td data-offset="${orig.offset}">${orig.offset}</td>
                <td data-length="${orig.length}">${orig.length}</td>
                <td data-origText="${orig.text}">${orig.text}</td>
                <td class="translation" data-translatedText="${translatedText}">${translatedText}</td>
                <td class="length-t" data-lengthT="${translatedText.length}">${translatedText.length}</td>
                <td><span class="edit-btn">✏️</span></td>
            `;

            // 🔹 botão editar
            tr.querySelector(".edit-btn").addEventListener("click", () => {
                const td = tr.querySelector(".translation");
                const tdLen = tr.querySelector(".length-t");
                const currentText = td.textContent;

                td.innerHTML = `
                    <input type="text" value="${currentText}" style="width:90%">
                    <span class="translate-btn">🌐</span>
                    <span class="save-btn">💾</span>
                    <span class="replace-btn">✏️</span>
                `;

                const input = td.querySelector("input");

                // Atualiza Length_T em tempo real
                input.addEventListener("input", () => {
                    const newText = input.value;
                    tdLen.textContent = newText.length;
                    input.style.backgroundColor = newText.length > orig.length ? "yellow" : "white";
                });

                // Enter salva
                input.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        td.querySelector(".save-btn").click();
                    }
                });

                // 🌐 Botão traduzir
                td.querySelector(".translate-btn").addEventListener("click", async () => {
                    const resposta = await fetch("/traduzir", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            offset: orig.offset,
                            original: orig.text
                        })
                    });

                    const data = await resposta.json();
                    if (data.success) {
                        input.value = data.translation;
                        tdLen.textContent = data.translation.length;
                        input.style.backgroundColor = data.translation.length > orig.length ? "yellow" : "white";
                    } else {
                        alert("❌ Erro ao traduzir: " + data.message);
                    }
                });

                // Botão salvar
                td.querySelector(".save-btn").addEventListener("click", () => {
                    const newText = input.value;
                    td.textContent = newText;
                    tdLen.textContent = newText.length;

                    this.changes[orig.offset] = newText;

                    const entry = this.translatedData.find(t => t.offset === orig.offset);
                    if (entry) entry.text = newText;
                    else this.translatedData.push({ offset: orig.offset, length: orig.length, text: newText });

                    this.renderTable();
                });


                td.querySelector('.replace-btn').addEventListener('click', async (event) => {
                    alert("Você será solicitado a inserir o novo texto para substituir esta entrada.");

                    const row = event.target.closest('tr');

                    // Pegando os valores diretamente dos <td>
                    const offset = parseInt(row.querySelector('td[data-offset]')?.dataset.offset);
                    const length = parseInt(row.querySelector('td[data-length]')?.dataset.length);
                    const text = input.value;

                    console.log("Offset:", offset, "Length:", length, "Texto Traduzido:", text);

                    if (isNaN(offset) || isNaN(length) || !text) {
                        this.webConsoleLog("❌ Erro: Dados inválidos encontrados. Verifique se os data-* estão corretos.");
                        return;
                    }

                    try {
                        const resposta = await fetch("/substituir", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ offset, length, novoTexto: text })
                        });

                        const data = await resposta.json();

                        if (data.success) {
                            this.webConsoleLog("✅ Substituição feita com sucesso!");
                            this.webConsoleLog("✅ " + data.message);
                        } else {
                            this.webConsoleLog("❌ " + data.message + `\n ${data.error}`);
                        }
                    } catch (error) {
                        this.webConsoleLog("❌ Erro na requisição: " + error.message);
                    }
                });




            });



            this.tableBody.appendChild(tr);
        });


        // Botão para abrir/fechar o painel
        document.getElementById("bulk-edit-btn").addEventListener("click", () => {
            const panel = document.getElementById("bulk-edit-panel");
            panel.style.display = panel.style.display === "none" ? "block" : "none";
        });

        // Botão aplicar alterações localmente
        document.getElementById("bulk-apply-btn").addEventListener("click", () => {
            const oldText = document.getElementById("bulk-old").value.trim();
            const newText = document.getElementById("bulk-new").value.trim();

            if (!oldText || !newText) {
                console.log("⚠️ Preencha os dois campos.");
                return;
            }

            // Descobrir todas as traduções com o texto correspondente
            const altered = editor.translatedData.filter(entry => entry.text === oldText);

            if (altered.length === 0) {
                console.log("⚠️ Nenhuma ocorrência encontrada para esse texto.");
                return;
            }

            // Aplicar alterações localmente
            altered.forEach(entry => {
                entry.text = newText;
                editor.changes[entry.offset] = newText; // marca para salvar depois
            });

            console.log(`✅ ${altered.length} ocorrências alteradas localmente. Clique em "Salvar Alterações" para persistir no JSON.`);

            // Atualizar tabela
            editor.renderTable();
        });




        // remover aviso antigo
        const oldAviso = document.getElementById("aviso-blob");
        if (oldAviso) oldAviso.remove();

        if (!encontrou && searchText) {
            const aviso = document.createElement("div");
            aviso.id = "aviso-blob";
            aviso.innerHTML = `
                <p style="color:red;">Texto não encontrado no JSON.</p>
                <button id="btn-procurar-blob">🔍 Procurar no Blob</button>
                <div id="resultado-procurar"></div>
            `;
            this.tableBody.parentElement.after(aviso);

            document.getElementById("btn-procurar-blob").addEventListener("click", async () => {
                this.searchTextInBlob(searchText)
            });
        }
    }

    async saveChanges() {
        const changesArray = Object.entries(this.changes).map(([offset, text]) => ({
            offset: parseInt(offset),
            text
        }));

        if (changesArray.length === 0) {
            alert("Nenhuma alteração feita.");
            return;
        }

        const response = await fetch("/salvar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(changesArray)
        });

        const result = await response.text();
        alert(result);
        this.changes = {};
    }

    webConsoleLog(message) {
        let logDiv = document.getElementById("web-console");

        setTimeout(() => {
            logDiv.innerText = ""; // limpa logs antigos
        }, 1000);

        setTimeout(() => {
            const p = document.createElement("p");
            p.textContent = message;
            logDiv.appendChild(p);
            logDiv.scrollTop = logDiv.scrollHeight;
        }, 2000);
    }


    async translateAll() {
        const rows = this.tableBody.querySelectorAll("tr");
        if (rows.length === 0) {
            alert("Nenhuma linha para traduzir no filtro atual.");
            return;
        }

        for (let row of rows) {
            const offset = parseInt(row.children[1].textContent); // coluna offset
            const original = row.children[3].textContent; // coluna texto original
            const tdTranslation = row.querySelector(".translation");
            const tdLen = row.querySelector(".length-t");

            try {
                const resposta = await fetch("/traduzir", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ offset, original })
                });

                const data = await resposta.json();
                if (data.success) {
                    tdTranslation.textContent = data.translation;
                    tdLen.textContent = data.translation.length;

                    // atualizar os dados locais
                    const entry = this.translatedData.find(t => t.offset === offset);
                    if (entry) entry.text = data.translation;
                    else this.translatedData.push({ offset, length: parseInt(row.children[2].textContent), text: data.translation });

                    this.changes[offset] = data.translation;
                } else {
                    console.error("Erro ao traduzir offset " + offset, data.message);
                }
            } catch (err) {
                console.error("Falha na tradução de offset " + offset, err);
            }
        }

        alert("✅ Tradução em massa concluída para a tabela filtrada.");
    }

    async searchTextInBlob(searchText) {
        const resposta = await fetch("/procurar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texto: searchText })
        });

        const data = await resposta.json();
        const resultadoDiv = document.getElementById("resultado-procurar");

        if (data.success && resultadoDiv) {
            resultadoDiv.innerHTML = `<p style="color:green;">✅ ${data.message}</p>`;

            if (Array.isArray(data.data)) {
                // Se for lista, adiciona todos os itens individualmente
                this.originalData.push(...data.data);
            } else if (data.data) {
                // Se for um único objeto, adiciona normalmente
                this.originalData.push(data.data);
            }

            this.renderTable();
        } else if (resultadoDiv) {
            resultadoDiv.innerHTML = `<p style="color:red;">❌ ${data.message}</p>`;
        } else if (data.success) {
            this.webConsoleLog("✅ " + data.message);

            if (Array.isArray(data.data)) {
                this.originalData.push(...data.data);
            } else if (data.data) {
                this.originalData.push(data.data);
            }

            this.renderTable();
        } else {
            this.webConsoleLog("❌ " + data.message);
        }
    }



    async searchTextInBlobSequences(searchText) {
        const resposta = await fetch("/procurar_Sequences", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ texto: searchText })
        });

        const data = await resposta.json();
        const resultadoDiv = document.getElementById("resultado-procurar");

        if (data.success && resultadoDiv) {
            resultadoDiv.innerHTML = `<p style="color:green;">✅ ${data.message}</p>`;
            console.log("Adicionando ao originalData:", data.data);

            if (Array.isArray(data.data)) {
                this.originalData.push(...data.data);
            } else if (data.data) {
                this.originalData.push(data.data);
            }

            this.renderTable();
        } else if (resultadoDiv) {
            resultadoDiv.innerHTML = `<p style="color:red;">❌ ${data.message}</p>`;
        } else if (data.success) {
            this.webConsoleLog("✅ " + data.message);
            console.log("Adicionando ao originalData:", data.data);

            if (Array.isArray(data.data)) {
                this.originalData.push(...data.data);
            } else if (data.data) {
                this.originalData.push(data.data);
            }

            this.renderTable();
        } else {
            this.webConsoleLog("❌ " + data.message);
        }
    }


    async openGame() {
        try {
            const resposta = await fetch("/abrir-jogo", {
                method: "POST"
            });

            const data = await resposta.json();
            const resultadoDiv = document.getElementById("resultado-procurar");

            if (data.success) {
                const mensagem = `✅ ${data.message || "Jogo aberto com sucesso."}`;
                if (resultadoDiv) {
                    resultadoDiv.innerHTML = `<p style="color:green;">${mensagem}</p>`;
                }
                this.webConsoleLog(mensagem);
            } else {
                const mensagem = `❌ ${data.message || "Falha ao abrir o jogo."}`;
                const erroDetalhado = data.error ? `\n\n${data.error}` : "";
                if (resultadoDiv) {
                    resultadoDiv.innerHTML = `<p style="color:red;">${mensagem}</p>`;
                }
                this.webConsoleLog(mensagem + erroDetalhado);
            }
        } catch (error) {
            console.error("Erro ao tentar abrir o jogo:", error);
            const resultadoDiv = document.getElementById("resultado-procurar");
            if (resultadoDiv) {
                resultadoDiv.innerHTML = `<p style="color:red;">❌ Erro ao conectar com o servidor.</p>`;
            }
            this.webConsoleLog("❌ Erro ao abrir o jogo: " + error.message);
        }
    }




}

// 🔹 Cria a instância global




async function loadConfigAndStart() {
    try {
        // Carrega o config.json
        const configResponse = await fetch("config.json");
        const config = await configResponse.json();

        // Pega o perfil padrão dentro do próprio config.json
        const profile = config.profile; // ex: "fr_FR"

        if (!profile) {
            alert("Perfil padrão não definido no config.json");
            return;
        }

        // Pega as configurações do perfil
        const perfil = config[profile];

        if (!perfil) {
            alert(`Perfil ${profile} não encontrado no config.json`);
            return;
        }

        // Busca os arquivos de strings originais e traduzidas conforme config
        const originalFile = perfil.string_output_json.replace(/^public\//, "");
        const translatedFile = perfil.translated_strings_json.replace(/^public\//, "");


        // Faz fetch dos arquivos JSON
        const [original, translated] = await Promise.all([
            fetch(originalFile).then(r => r.json()),
            fetch(translatedFile).then(r => r.json())
        ]);

        // Cria o editor com os dados carregados
        editor = new TranslationEditor(original, translated);

    } catch (e) {
        console.error("Erro ao carregar config ou arquivos JSON:", e);
        alert("Erro ao carregar arquivos de tradução. Veja o console para detalhes.");
    }
}

// Inicializa o editor lendo o perfil padrão do config.json
loadConfigAndStart();
