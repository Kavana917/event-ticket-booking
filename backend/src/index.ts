import app from "./http/app";
const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`Event ticket API listening on ${port}`));
