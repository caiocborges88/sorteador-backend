const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.use(cors());
app.use(express.json()); // Permite receber dados em JSON

// Inicializa a IA da Google com a chave escondida
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Rota principal para ouvir os pedidos do aplicativo
app.post('/api/sortear', async (req, res) => {
    try {
        const { appMode, societyLinhaMode, presentes, climaLocal, climaHorario } = req.body;

        if (!presentes || presentes.length === 0) {
            return res.status(400).json({ erro: "Nenhum jogador presente recebido." });
        }

        // 1. Montar a lista de jogadores em texto
        let inputText = `MODALIDADE: ${appMode.toUpperCase()}.\nJOGADORES PRESENTES:\n`;
        presentes.forEach(p => { 
            inputText += `- ID: ${p.id} | Nome: ${p.name} | Força: ${p.force} | Posição: ${p.pos}\n`; 
        });

        // 2. Definir a instrução de Clima (se o utilizador enviou os dados)
        let climaInstruction = "";
        let tools = undefined;
        if (climaLocal && climaHorario) {
            climaInstruction = `\nPESQUISA DE CLIMA: Utilize a pesquisa do Google para procurar a previsão do tempo real para "${climaLocal}" em "${climaHorario}". Inclua no JSON uma propriedade raiz chamada "clima" com a previsão curta (ex: "⛅ 22°C - Sem chuva").`;
            tools = [{ googleSearch: {} }];
        }

        // 3. Definir a instrução do Sistema (Society ou Campo)
        const limiteSociety = Number(societyLinhaMode) + 1;
        let systemInstruction = appMode === 'society' ? 
            `Você é um algoritmo de sorteio para society.\nCrie "Time_1", "Time_2", "Time_3" (e "Time_4" se necessário para acomodar todos).\nFORMATO EXATO: MÁXIMO DE ${limiteSociety} JOGADORES POR TIME (sendo ${societyLinhaMode} na linha e 1 Goleiro).\nRESTRICÕES:\n1. Times DEVEM começar completos de acordo com o limite de ${limiteSociety}.\n2. Máximo 1 Goleiro por time.\n3. Equilibre as forças.\n4. REGRA DE EQUILÍBRIO: Se sortear dois ou mais jogadores de Força 3 para o mesmo time, DEVE colocar no mínimo dois jogadores de Força 1 neste mesmo time para compensar.\nIMPORTANTE: RETORNE A PROPRIEDADE "id" EXATA.${climaInstruction}\nJSON APENAS:\n{"clima": "previsão aqui", "Time_1": [{"id": 123456789, "nome": "Nome", "forca": 2, "gk": false, "posicao_detalhada": "Linha"}], "Time_2": [], "Time_3": []}` :
            `Você é um algoritmo de sorteio para Campo.\nDistribua em "Time_1", "Time_2" e "Reservas".\nRESTRICÕES:\n1. Max 11 por time.\n2. Max 1 Goleiro no Time_1 e 1 no Time_2.\n3. Distribua posições.\n4. REGRA DE EQUILÍBRIO: Se sortear dois ou mais jogadores de Força 3 para o mesmo time, DEVE colocar no mínimo dois jogadores de Força 1 neste mesmo time para compensar.\nIMPORTANTE: RETORNE A PROPRIEDADE "id" EXATA.${climaInstruction}\nJSON APENAS:\n{"clima": "previsão aqui", "Time_1": [{"id": 123456789, "nome": "Nome", "forca": 2, "gk": false, "posicao_detalhada": "Zagueiro"}], "Time_2": [], "Reservas": []}`;

        // 4. Configurar e chamar o Gemini
        const model = genAI.getGenerativeModel({ 
            model: "gemini-2.5-flash",
            systemInstruction: systemInstruction,
            tools: tools
        });

        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: inputText }] }],
            generationConfig: { temperature: 0.2 }
        });

        // 5. Limpar a resposta e devolver em formato JSON seguro
        const responseText = result.response.text();
        const cleanJsonString = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const jsonFinal = JSON.parse(cleanJsonString);

        return res.json(jsonFinal);

    } catch (error) {
        console.error("Erro no Gemini:", error);
        return res.status(500).json({ erro: "A Inteligência Artificial falhou.", detalhes: error.message });
    }
});

// Ligar o servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Back-end do Sorteador a correr na porta ${PORT}`);
    console.log(`🔒 Chave API protegida com sucesso!`);
});