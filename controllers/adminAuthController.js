const authService = require("../services/authService");

/**
 * @desc    Authenticate admin and set JWT in httpOnly cookie
 * @route   POST /admin/login
 * @access  Public
 */
const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    const result = await authService.authenticateAdmin(username, password);

    if (!result) {
      return res.status(401).render("auth/login", {
        title: "MoVero Admin — Login",
        error: "Invalid username or password.",
        csrfToken: res.locals.csrfToken,
      });
    }

    if (result.blocked) {
      return res.status(403).render("auth/login", {
        title: "MoVero Admin — Login",
        error: result.message,
        csrfToken: res.locals.csrfToken,
      });
    }

    // Set httpOnly cookie (ONLY auth mechanism — token NEVER in response body)
    res.cookie("token", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.redirect("/dashboard");
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Logout admin (clear cookie and redirect)
 * @route   POST /admin/logout
 * @access  Private
 */
const logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  return res.redirect("/dash-bord");
};

module.exports = {
  login,
  logout,
};
