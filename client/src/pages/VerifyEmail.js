import { Link, useSearchParams } from "react-router-dom";
import { useMutation } from "@apollo/client/react";
import { Button } from "semantic-ui-react";

import { VERIFY_EMAIL_MUTATION, getFieldErrors } from "../utils/graphql";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [verifyEmail, { loading, data, error }] = useMutation(
    VERIFY_EMAIL_MUTATION,
    { variables: { token }, onError() {} }
  );

  // Verifying needs a click so that email link scanners can't use up the token
  return (
    <div className="form-container auth-container">
      <div className="auth-form auth-notice">
        <h1 className="auth-title">
          {data ? "Email verified" : "Verify your email"}
        </h1>
        {data ? (
          <Button as={Link} to="/login" primary>
            Log in
          </Button>
        ) : (
          <Button
            primary
            loading={loading}
            disabled={loading || !token}
            onClick={() => verifyEmail()}
          >
            Verify my email
          </Button>
        )}
      </div>
      {(error || !token) && (
        <div className="ui error message auth-error-message">
          <p>
            {error
              ? getFieldErrors(error).general
              : "This verification link is incomplete."}{" "}
            <Link to="/login">Log in</Link> to request a new one.
          </p>
        </div>
      )}
    </div>
  );
};

export default VerifyEmail;
