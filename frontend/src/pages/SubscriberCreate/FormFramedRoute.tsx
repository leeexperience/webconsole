import { Box, Button, Table, TableBody, TableCell, TableRow, TextField, Typography } from "@mui/material";
import { useFieldArray } from "react-hook-form";
import { useSubscriptionForm } from "../../hooks/subscription-form";
import {
  FRAMED_ROUTE_LIMIT_MESSAGE,
  MAX_IPV4_FRAMED_ROUTES,
  defaultFrameRoute,
} from "../../lib/dtos/framed-route";

interface FormFramedRouteProps {
  snssaiIndex: number;
  dnn: string;
}

export default function FormFramedRoute({ snssaiIndex, dnn }: FormFramedRouteProps) {
  const { control, register, validationErrors } = useSubscriptionForm();
  const name = `SnssaiConfigurations.${snssaiIndex}.dnnConfigurations.${dnn}.ipv4FrameRouteList` as const;
  const { fields, append, remove } = useFieldArray({ control, name });

  const listErrors: any =
    validationErrors.SnssaiConfigurations?.[snssaiIndex]?.dnnConfigurations?.[dnn]?.ipv4FrameRouteList;
  const limitError =
    fields.length > MAX_IPV4_FRAMED_ROUTES
      ? FRAMED_ROUTE_LIMIT_MESSAGE
      : (listErrors?.message ?? listErrors?.root?.message);

  return (
    <Box sx={{ m: 2 }} id={`framed-routes-${snssaiIndex}-${dnn}`}>
      <h4>Framed Routes (IPv4)</h4>
      <Typography variant="body2" color="text.secondary">
        Networks behind the UE (for example a LAN behind a CPE) that are routed through this PDU
        session. The current SMF accepts at most {MAX_IPV4_FRAMED_ROUTES} per DNN.
      </Typography>
      <Table>
        <TableBody>
          {fields.map((field, i) => (
            <TableRow key={field.id}>
              <TableCell style={{ width: "80%" }}>
                <TextField
                  {...register(`${name}.${i}.ipv4Mask`)}
                  error={listErrors?.[i]?.ipv4Mask !== undefined}
                  helperText={listErrors?.[i]?.ipv4Mask?.message}
                  label="IPv4 Network (CIDR)"
                  placeholder="192.168.10.0/24"
                  variant="outlined"
                  required
                  fullWidth
                />
              </TableCell>
              <TableCell style={{ width: "20%" }}>
                <Button
                  color="secondary"
                  variant="contained"
                  onClick={() => remove(i)}
                  sx={{ m: 2, backgroundColor: "red", "&:hover": { backgroundColor: "red" } }}
                >
                  DELETE
                </Button>
              </TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell colSpan={2}>
              <Button
                color="secondary"
                variant="contained"
                onClick={() => append(defaultFrameRoute())}
                sx={{ m: 0 }}
              >
                +FRAMED ROUTE
              </Button>
              {limitError && (
                <Typography color="error" variant="body2" sx={{ mt: 1 }} role="alert">
                  {limitError}
                </Typography>
              )}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Box>
  );
}
