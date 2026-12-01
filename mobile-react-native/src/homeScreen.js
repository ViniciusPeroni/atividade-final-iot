import React, { useEffect, useRef, useState } from "react";
import { Text, Button, TextInput, ScrollView, StyleSheet } from "react-native";
import api from "./axios/axios";

const HomeScreen = () => {
  const [stateLED, setStateLED] = useState({ value: null });
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState(null);
  const [novoLimite, setNovoLimite] = useState("");
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  // Consulta os feeds sem sobrepor requisições
  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      try {
        const [respostaLED, respostaLDR] = await Promise.all([
          api.getLED(),
          api.getLuminosidade(),
        ]);
        const valorLED = String(respostaLED.data.value).trim().toLowerCase();
        const valorLDR = Number(respostaLDR.data.value);

        if (valorLED === "true" || valorLED === "false") {
          setStateLED({ value: valorLED === "true" });
        }
        if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
          setLuminosidade(valorLDR);
        }
        setMensagem("Dados sincronizados");
      } catch (error) {
        setMensagem("Não foi possível consultar os feeds.");
      }

      // Os feeds do modo automático podem ainda não ter valores publicados
      try {
        const [respostaModo, respostaLimite] = await Promise.all([
          api.getModoAutomatico(),
          api.getLimiteLuz(),
        ]);
        const valorModo = String(respostaModo.data.value).trim().toLowerCase();
        const valorLimite = Number(respostaLimite.data.value);

        if (valorModo === "true" || valorModo === "false") {
          setModoAutomatico(valorModo === "true");
        }
        if (Number.isFinite(valorLimite) && valorLimite >= 0 && valorLimite <= 100) {
          setLimiteLuz(valorLimite);
        }
      } catch {
        // Mantém os últimos valores conhecidos
      }
    } finally {
      ocupado.current = false;
    }
  }

  // Consulta imediatamente e depois a cada 3 segundos
  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  // Publica um novo comando apenas quando o usuário toca no botão
  async function ledToggle() {
    if (ocupado.current || stateLED.value === null || modoAutomatico === true) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !stateLED.value;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setStateLED({ value: novoEstado });
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function alternarModoAutomatico() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    const novoModo = modoAutomatico !== true;

    try {
      await api.setModoAutomatico({ value: String(novoModo) });
      setModoAutomatico(novoModo);
      setMensagem(novoModo ? "Modo automático ativado" : "Modo manual ativado");
    } catch {
      setMensagem("Não foi possível alterar o modo automático.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function aplicarLimite() {
    if (ocupado.current) return;

    const valor = Number(novoLimite);
    if (novoLimite === "" || !Number.isInteger(valor) || valor < 0 || valor > 100) {
      setMensagem("Informe um limite entre 0 e 100.");
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz({ value: String(valor) });
      setLimiteLuz(valor);
      setNovoLimite("");
      setMensagem("Limite de luz atualizado");
    } catch {
      setMensagem("Não foi possível enviar o limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.titulo}>Controle de iluminação IoT</Text>
      <Text style={styles.texto}>
        LED: {stateLED.value === null ? "Aguardando leitura" : stateLED.value ? "Ligado" : "Desligado"}
      </Text>
      <Text style={styles.texto}>
        Luminosidade: {luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}
      </Text>
      <Button
        title={stateLED.value ? "Desligar LED" : "Ligar LED"}
        onPress={ledToggle}
        disabled={enviando || stateLED.value === null || modoAutomatico === true}
        color="#164E82"
      />
      {modoAutomatico === true && (
        <Text style={styles.aviso}>
          Modo automático ativo: o LED é controlado pela ESP32 conforme a luminosidade. Desative o modo automático para usar o controle manual.
        </Text>
      )}

      <Text style={styles.subtitulo}>Modo automático</Text>
      <Text style={styles.texto}>
        Modo atual: {modoAutomatico === null ? "Aguardando leitura" : modoAutomatico ? "Automático" : "Manual"}
      </Text>
      <Text style={styles.texto}>
        Limite atual: {limiteLuz === null ? "Aguardando leitura" : `${limiteLuz}%`}
      </Text>
      <Button
        title={modoAutomatico === true ? "Voltar ao modo manual" : "Ativar modo automático"}
        onPress={alternarModoAutomatico}
        disabled={enviando}
        color="#164E82"
      />

      <Text style={styles.texto}>Novo limite de luz (%)</Text>
      <TextInput
        style={styles.entrada}
        value={novoLimite}
        onChangeText={(texto) => setNovoLimite(texto.replace(/[^0-9]/g, ""))}
        keyboardType="numeric"
        maxLength={3}
        accessibilityLabel="Novo limite de luz em porcentagem"
        placeholder="0 a 100"
        placeholderTextColor="#64748B"
      />
      <Button
        title="Aplicar limite"
        onPress={aplicarLimite}
        disabled={enviando}
        color="#164E82"
      />

      <Text style={styles.mensagem}>{mensagem}</Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: "#F4F6F9" },
  titulo: { fontSize: 24, fontWeight: "bold", color: "#172B40" },
  subtitulo: { fontSize: 20, fontWeight: "bold", color: "#172B40", marginTop: 8 },
  texto: { fontSize: 18, color: "#172B40" },
  entrada: {
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 18,
    color: "#172B40",
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#64748B",
    borderRadius: 8,
  },
  aviso: { fontSize: 16, color: "#7F1D1D", fontWeight: "bold" },
  mensagem: { fontSize: 16, color: "#334155" },
});

export default HomeScreen;
