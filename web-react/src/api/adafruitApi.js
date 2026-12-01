import axios from "axios";

const api = axios.create({
  baseURL: "/adafruit/",
  timeout: 10000,
  headers: {
    accept: "application/json",
    "Content-Type": "application/json",
  },
});

const adafruitApi = {
  toggleLED: (stateLED) => api.post("estadoled/data", stateLED),
  getLED: () => api.get("estadoled/data/last"),
  getLuminosidade: () => api.get("luminosidade/data/last"),
  setModoAutomatico: (modo) => api.post("modoautomatico/data", modo),
  getModoAutomatico: () => api.get("modoautomatico/data/last"),
  setLimiteLuz: (limite) => api.post("limiteluz/data", limite),
  getLimiteLuz: () => api.get("limiteluz/data/last"),
};

export default adafruitApi;
