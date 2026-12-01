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
};

export default adafruitApi;
