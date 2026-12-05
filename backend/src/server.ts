import { app } from "./app";
import { config } from "./config";

app.listen(config.PORT, () => console.log(`API do Trilha.Doc em http://localhost:${config.PORT}/api`));
