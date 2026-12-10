import axios from "axios";
import { getApiBaseUrl } from "@/lib/api-base";

export default axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 45_000,
});
