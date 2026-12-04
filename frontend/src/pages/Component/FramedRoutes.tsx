import { TableBody, TableCell, TableRow } from "@mui/material";
import { DnnConfiguration } from "../../api/api";

/** Detail-page row listing the IPv4 framed routes of one DNN. */
const FramedRoutes = ({ dnn }: { dnn: DnnConfiguration }) => {
  const routes = (dnn.ipv4FrameRouteList ?? []).map((r) => r.ipv4Mask).filter((m) => !!m);
  return (
    <TableBody>
      <TableRow>
        <TableCell style={{ width: "40%" }}>Framed Routes (IPv4)</TableCell>
        <TableCell className="framed-routes">
          {routes.length === 0 ? "Not Set" : routes.map((m) => <div key={m}>{m}</div>)}
        </TableCell>
      </TableRow>
    </TableBody>
  );
};

export default FramedRoutes;
