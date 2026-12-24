// Server-only: the page, assembled from the shell plus the pay flow.
import raw from "@/cash-app.txt?raw";
import payFlow from "@/pay-flow.txt?raw";

export default raw.replace("/*__PAY_FLOW__*/", () => payFlow);