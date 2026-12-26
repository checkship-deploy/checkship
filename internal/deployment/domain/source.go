package domain

import (
	"context"

	"github.com/checkship-deploy/checkship/pkg/apperr"
	"github.com/checkship-deploy/checkship/pkg/storage"
)

var (
	ErrNoValidSourceFound   = apperr.New("no_valid_source_found")
	ErrInvalidSourcePayload = apperr.New("invalid_source_payload")

	SourceDataTypes = storage.NewDiscriminatedMapper(func(sd SourceData) string { return sd.Kind() })
)

type (
	// Contains stuff related to how the deployment has been triggered.
	// The inner data depends on the Source which has been requested.
	SourceData interface {
		Kind() string
		NeedVersionControl() bool
	}

	// Represents a source which has initiated a deployment.
	Source interface {
		Prepare(context.Context, App, any) (SourceData, error)      // Prepare the given payload for the given application, doing any needed validation
		Fetch(context.Context, DeploymentContext, Deployment) error // Retrieve deployment data and store them in the given path before passing in to a provider
	}

	SourcesReader interface {
		// Retrieve the stored data of the sources of the given kind an application still needs:
		// what each environment serves, its latest deployment (used again when its settings
		// change), what is pending or running, and the given number of most recent ones.
		GetSourcesInUse(ctx context.Context, app AppID, kind string, recent int) ([]string, error)
	}
)
