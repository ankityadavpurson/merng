import { useMutation } from "@apollo/client/react";
import { Button } from "semantic-ui-react";

import { RESEND_VERIFICATION_MUTATION, getFieldErrors } from "../utils/graphql";

const ResendVerification = ({ username }) => {
  const [resend, { loading, data, error }] = useMutation(
    RESEND_VERIFICATION_MUTATION,
    {
      variables: { username },
      // The error is shown below; without a handler the click would reject
      onError() {},
    }
  );

  return (
    <div className="auth-resend">
      <Button
        type="button"
        basic
        color="blue"
        loading={loading}
        disabled={loading}
        onClick={() => resend()}
      >
        Resend verification email
      </Button>
      <p role="status">
        {error && getFieldErrors(error).general}
        {data && "Sent. Use the link in the newest email."}
      </p>
    </div>
  );
};

export default ResendVerification;
